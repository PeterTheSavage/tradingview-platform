import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as jwt from 'jsonwebtoken';

/**
 * User Data WebSocket Gateway
 * Provides real-time user-specific data streams (orders, positions, balances)
 * Requires JWT authentication
 * Namespace: /user
 */
@WebSocketGateway({
  namespace: '/user',
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow: boolean) => void) => {
      const allowedOrigins = process.env.CORS_ORIGINS?.split(',').map(o => o.trim()) || [];
      const isDev = process.env.NODE_ENV !== 'production';
      
      // Allow no-origin clients in development (electron/native apps)
      if (!origin && isDev) {
        callback(null, true);
        return;
      }
      
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('CORS not allowed'), false);
      }
    },
    credentials: true,
  },
})
export class UserDataGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(UserDataGateway.name);
  private redis: Redis;
  private redisSub: Redis;
  private subscriptions = new Map<string, Set<string>>(); // userId -> Set of socketIds
  private userSockets = new Map<string, string>(); // socketId -> userId
  private sequenceNumbers = new Map<string, number>(); // userId -> sequence number
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private jwtPublicKey: string;
  private jwtIssuer: string;
  private jwtAudience: string;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);
    this.redisSub = new Redis(redisUrl);
    
    // Load JWT verification settings
    this.jwtPublicKey = this.configService.get('JWT_PUBLIC_KEY', '').replace(/\\n/g, '\n');
    this.jwtIssuer = this.configService.get('JWT_ISSUER', 'trading-platform');
    this.jwtAudience = this.configService.get('JWT_AUDIENCE', 'trading-platform-api');
    
    if (!this.jwtPublicKey) {
      this.logger.error('JWT_PUBLIC_KEY not configured - authentication will fail');
    }
  }

  afterInit(_server: Server) {
    this.logger.log('User Data WebSocket Gateway initialized');
    
    // Setup Redis Pub/Sub listeners
    this.setupRedisPubSub();
    
    // Start heartbeat
    this.heartbeatInterval = setInterval(() => {
      this.server.emit('heartbeat', { timestamp: Date.now() });
    }, 30000); // 30s heartbeat
  }

  async handleConnection(client: Socket) {
    try {
      // Extract JWT token from handshake
      const token = client.handshake.auth.token || 
                    client.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        this.logger.warn(`Connection rejected: No token provided (${client.id})`);
        client.emit('error', { message: 'Authentication required: No token provided' });
        client.disconnect();
        return;
      }

      // Verify JWT token with RS256
      let decoded: any;
      try {
        decoded = jwt.verify(token, this.jwtPublicKey, {
          algorithms: ['RS256'],
          issuer: this.jwtIssuer,
          audience: this.jwtAudience,
        });
      } catch (error: unknown) {
        const err = error as Error;
        this.logger.warn(`JWT verification failed: ${err.message} (${client.id})`);
        client.emit('error', { 
          message: 'Authentication failed: Invalid token',
          reason: err.message 
        });
        client.disconnect();
        return;
      }

      // Extract userId from token claims
      const userId = decoded.sub || decoded.userId;
      
      if (!userId) {
        this.logger.warn(`Token missing userId claim (${client.id})`);
        client.emit('error', { message: 'Invalid token: Missing user identifier' });
        client.disconnect();
        return;
      }

      this.logger.log(`User ${userId} connected: ${client.id}`);
      
      // Track user-socket mapping
      this.userSockets.set(client.id, userId);
      
      if (!this.subscriptions.has(userId)) {
        this.subscriptions.set(userId, new Set());
      }
      this.subscriptions.get(userId)!.add(client.id);

      // Initialize sequence number for this user
      const lastSeq = await this.redis.get(`seq:${userId}`) || '0';
      this.sequenceNumbers.set(userId, parseInt(lastSeq, 10));

      client.emit('connected', {
        message: 'Connected to User Data Gateway',
        userId,
        sequence: this.sequenceNumbers.get(userId),
        timestamp: Date.now(),
      });

      // Auto-subscribe to user channels
      await this.subscribeUserChannels(client, userId);
      
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Connection error: ${err.message}`);
      client.emit('error', { message: 'Authentication failed' });
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = this.userSockets.get(client.id);
    
    if (userId) {
      this.logger.log(`User ${userId} disconnected: ${client.id}`);
      
      // Clean up subscriptions
      const clientIds = this.subscriptions.get(userId);
      if (clientIds) {
        clientIds.delete(client.id);
        
        // If no more sockets for this user, unsubscribe from Redis
        if (clientIds.size === 0) {
          this.subscriptions.delete(userId);
          this.sequenceNumbers.delete(userId);
          this.redisSub.unsubscribe(
            `user:${userId}:orders`,
            `user:${userId}:positions`,
            `user:${userId}:balances`,
          );
          this.logger.log(`Unsubscribed from Redis channels for user ${userId}`);
        }
      }
      
      this.userSockets.delete(client.id);
    }
  }

  @SubscribeMessage('ping')
  handlePing(client: Socket) {
    const userId = this.userSockets.get(client.id);
    client.emit('pong', {
      userId,
      sequence: userId ? this.sequenceNumbers.get(userId) : undefined,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('request_snapshot')
  async handleRequestSnapshot(client: Socket, payload: { channel: string }) {
    const userId = this.userSockets.get(client.id);
    
    if (!userId) {
      throw new WsException('Not authenticated');
    }

    const { channel } = payload;
    
    if (!['orders', 'positions', 'balances'].includes(channel)) {
      throw new WsException('Invalid channel');
    }

    await this.sendSnapshot(client, userId, channel);
  }

  private async subscribeUserChannels(client: Socket, userId: string) {
    const channels = [
      `user:${userId}:orders`,
      `user:${userId}:positions`,
      `user:${userId}:balances`,
    ];

    await this.redisSub.subscribe(...channels);
    this.logger.log(`Subscribed to Redis channels: ${channels.join(', ')}`);

    // Join Socket.IO rooms
    client.join(`user:${userId}:orders`);
    client.join(`user:${userId}:positions`);
    client.join(`user:${userId}:balances`);

    // Send initial snapshots
    await this.sendSnapshot(client, userId, 'orders');
    await this.sendSnapshot(client, userId, 'positions');
    await this.sendSnapshot(client, userId, 'balances');
  }

  private setupRedisPubSub() {
    this.redisSub.on('message', (channel: string, message: string) => {
      try {
        const data = JSON.parse(message);
        
        // Extract userId and channel type
        const parts = channel.split(':');
        if (parts.length !== 3 || parts[0] !== 'user') {
          return;
        }
        
        const userId = parts[1];
        const channelType = parts[2];
        
        // Increment sequence number
        const currentSeq = this.sequenceNumbers.get(userId) || 0;
        const newSeq = currentSeq + 1;
        this.sequenceNumbers.set(userId, newSeq);
        
        // Store sequence in Redis
        this.redis.set(`seq:${userId}`, newSeq.toString(), 'EX', 3600);
        
        // Emit to user's Socket.IO room with sequence number
        this.server.to(`user:${userId}:${channelType}`).emit(channelType, {
          data,
          sequence: newSeq,
          timestamp: Date.now(),
        });
      } catch (error: unknown) {
        const err = error as Error;
        this.logger.error(`Failed to parse Redis message: ${err.message}`);
      }
    });

    this.redisSub.on('error', (error: Error) => {
      this.logger.error(`Redis Pub/Sub error: ${error.message}`);
    });
  }

  private async sendSnapshot(client: Socket, userId: string, channel: string) {
    try {
      const currentSeq = this.sequenceNumbers.get(userId) || 0;
      
      switch (channel) {
        case 'orders':
          // Fetch active orders from cache or database
          const ordersData = await this.redis.get(`cache:user:${userId}:orders`);
          const orders = ordersData ? JSON.parse(ordersData) : [];
          
          client.emit('orders_snapshot', {
            orders,
            sequence: currentSeq,
            timestamp: Date.now(),
          });
          break;

        case 'positions':
          const positionsData = await this.redis.get(`cache:user:${userId}:positions`);
          const positions = positionsData ? JSON.parse(positionsData) : [];
          
          client.emit('positions_snapshot', {
            positions,
            sequence: currentSeq,
            timestamp: Date.now(),
          });
          break;

        case 'balances':
          const balancesData = await this.redis.get(`cache:user:${userId}:balances`);
          const balances = balancesData ? JSON.parse(balancesData) : [];
          
          client.emit('balances_snapshot', {
            balances,
            sequence: currentSeq,
            timestamp: Date.now(),
          });
          break;
      }
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to send snapshot for ${userId}:${channel}: ${err.message}`);
    }
  }

  onModuleDestroy() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    this.redis.disconnect();
    this.redisSub.disconnect();
  }
}
