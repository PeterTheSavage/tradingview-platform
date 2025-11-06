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

/**
 * Market Data WebSocket Gateway
 * Provides real-time market data streams (orderbook, trades, ticker) from Redis Pub/Sub
 * Namespace: /market
 */
@WebSocketGateway({
  namespace: '/market',
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow: boolean) => void) => {
      const allowedOrigins = process.env.CORS_ORIGINS?.split(',').map((o: string) => o.trim()) || [];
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
export class MarketDataGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MarketDataGateway.name);
  private redis: Redis;
  private redisSub: Redis;
  private subscriptions = new Map<string, Set<string>>(); // symbol -> Set of socketIds
  private heartbeatInterval: NodeJS.Timeout;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);
    this.redisSub = new Redis(redisUrl);
  }

  afterInit(server: Server) {
    this.logger.log('Market Data WebSocket Gateway initialized');
    
    // Setup Redis Pub/Sub listeners
    this.setupRedisPubSub();
    
    // Start heartbeat
    this.heartbeatInterval = setInterval(() => {
      this.server.emit('heartbeat', { timestamp: Date.now() });
    }, 30000); // 30s heartbeat
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    client.emit('connected', {
      message: 'Connected to Market Data Gateway',
      timestamp: Date.now(),
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    
    // Clean up all subscriptions for this client
    for (const [symbol, clientIds] of this.subscriptions.entries()) {
      if (clientIds.has(client.id)) {
        clientIds.delete(client.id);
        
        // If no more clients for this symbol, unsubscribe from Redis
        if (clientIds.size === 0) {
          this.subscriptions.delete(symbol);
          // Unsubscribe from all possible channels
          const channelsToUnsub = [
            `orderbook:${symbol}`,
            `trades:${symbol}`,
            `ticker:${symbol}`,
            `candles:${symbol}:1m`,
            `candles:${symbol}:5m`,
            `candles:${symbol}:15m`,
            `candles:${symbol}:1h`,
            `candles:${symbol}:4h`,
            `candles:${symbol}:1d`,
          ];
          this.redisSub.unsubscribe(...channelsToUnsub);
          this.logger.log(`Unsubscribed from Redis channels for ${symbol}`);
        }
      }
    }
  }

  @SubscribeMessage('subscribe')
  async handleSubscribe(client: Socket, payload: { symbol: string; channels: string[] }) {
    const { symbol, channels } = payload;
    
    if (!symbol || !channels || !Array.isArray(channels)) {
      throw new WsException('Invalid subscription payload');
    }

    this.logger.log(`Client ${client.id} subscribing to ${symbol}: ${channels.join(', ')}`);

    // Track client subscription
    if (!this.subscriptions.has(symbol)) {
      this.subscriptions.set(symbol, new Set());
    }
    this.subscriptions.get(symbol).add(client.id);

    // Subscribe to Redis channels if first subscriber for this symbol
    const redisChannels = [];
    if (channels.includes('orderbook')) redisChannels.push(`orderbook:${symbol}`);
    if (channels.includes('trades')) redisChannels.push(`trades:${symbol}`);
    if (channels.includes('ticker')) redisChannels.push(`ticker:${symbol}`);
    
    // Handle candle subscriptions (format: "candles:1m", "candles:5m", etc.)
    channels.forEach(channel => {
      if (channel.startsWith('candles:')) {
        const interval = channel.split(':')[1];
        redisChannels.push(`candles:${symbol}:${interval}`);
      }
    });

    if (redisChannels.length > 0) {
      await this.redisSub.subscribe(...redisChannels);
      this.logger.log(`Subscribed to Redis channels: ${redisChannels.join(', ')}`);
    }

    // Join Socket.IO room for targeted emissions
    channels.forEach(channel => {
      client.join(`${symbol}:${channel}`);
    });

    // Send initial snapshot
    await this.sendSnapshot(client, symbol, channels);

    client.emit('subscribed', { symbol, channels, timestamp: Date.now() });
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(client: Socket, payload: { symbol: string; channels: string[] }) {
    const { symbol, channels } = payload;
    
    if (!symbol || !channels || !Array.isArray(channels)) {
      throw new WsException('Invalid unsubscription payload');
    }

    this.logger.log(`Client ${client.id} unsubscribing from ${symbol}: ${channels.join(', ')}`);

    // Leave Socket.IO rooms
    channels.forEach(channel => {
      client.leave(`${symbol}:${channel}`);
    });

    // Update subscriptions tracking
    const clientIds = this.subscriptions.get(symbol);
    if (clientIds) {
      clientIds.delete(client.id);
      
      if (clientIds.size === 0) {
        this.subscriptions.delete(symbol);
        const redisChannels = channels.map(ch => `${ch}:${symbol}`);
        this.redisSub.unsubscribe(...redisChannels);
        this.logger.log(`Unsubscribed from Redis channels: ${redisChannels.join(', ')}`);
      }
    }

    client.emit('unsubscribed', { symbol, channels, timestamp: Date.now() });
  }

  private setupRedisPubSub() {
    this.redisSub.on('message', (channel: string, message: string) => {
      try {
        const data = JSON.parse(message);
        
        // Determine channel type and symbol
        // Handle both "type:symbol" and "candles:symbol:interval" formats
        const parts = channel.split(':');
        
        if (parts[0] === 'candles') {
          // Format: candles:symbol:interval
          const symbol = parts[1];
          const interval = parts[2];
          const channelName = `candles:${interval}`;
          
          this.server.to(`${symbol}:${channelName}`).emit(channelName, {
            symbol,
            interval,
            data,
            timestamp: Date.now(),
          });
        } else {
          // Format: type:symbol
          const [channelType, symbol] = parts;
          
          this.server.to(`${symbol}:${channelType}`).emit(channelType, {
            symbol,
            data,
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        this.logger.error(`Failed to parse Redis message: ${error.message}`);
      }
    });

    this.redisSub.on('error', (error) => {
      this.logger.error(`Redis Pub/Sub error: ${error.message}`);
    });
  }

  private async sendSnapshot(client: Socket, symbol: string, channels: string[]) {
    try {
      for (const channel of channels) {
        switch (channel) {
          case 'orderbook':
            // Use ZREVRANGE for bids (highest price first), ZRANGE for asks (lowest price first)
            const bids = await this.redis.zrevrange(`ob:${symbol}:bids`, 0, 19);
            const asks = await this.redis.zrange(`ob:${symbol}:asks`, 0, 19);
            
            // Fetch quantities from hash
            const parseBids = [];
            for (const price of bids) {
              const quantity = await this.redis.hget(`ob:${symbol}:bids:qty`, price);
              if (quantity) {
                parseBids.push({ price, quantity });
              }
            }
            
            const parseAsks = [];
            for (const price of asks) {
              const quantity = await this.redis.hget(`ob:${symbol}:asks:qty`, price);
              if (quantity) {
                parseAsks.push({ price, quantity });
              }
            }
            
            client.emit('orderbook_snapshot', {
              symbol,
              bids: parseBids,
              asks: parseAsks,
              timestamp: Date.now(),
            });
            break;

          case 'trades':
            const trades = await this.redis.lrange(`trades:${symbol}`, 0, 99);
            client.emit('trades_snapshot', {
              symbol,
              trades: trades.map(t => JSON.parse(t)),
              timestamp: Date.now(),
            });
            break;

          case 'ticker':
            const ticker = await this.redis.get(`ticker:${symbol}`);
            if (ticker) {
              client.emit('ticker_snapshot', {
                symbol,
                ticker: JSON.parse(ticker),
                timestamp: Date.now(),
              });
            }
            break;

          default:
            // Handle candle snapshots (format: "candles:1m", "candles:5m", etc.)
            if (channel.startsWith('candles:')) {
              const interval = channel.split(':')[1];
              // Get candle history from Redis list (most recent first)
              const candleHistory = await this.redis.lrange(
                `candles:${symbol}:${interval}`,
                0,
                499 // Get up to 500 candles
              );
              
              const candles = candleHistory.map(c => JSON.parse(c)).reverse(); // Reverse to get chronological order
              
              client.emit(`candles:${interval}_snapshot`, {
                symbol,
                interval,
                candles,
                timestamp: Date.now(),
              });
            }
            break;
        }
      }
    } catch (error) {
      this.logger.error(`Failed to send snapshot for ${symbol}: ${error.message}`);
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
