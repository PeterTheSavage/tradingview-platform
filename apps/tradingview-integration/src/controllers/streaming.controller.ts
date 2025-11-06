import { Controller, Sse, Logger, MessageEvent, UseGuards, Req } from '@nestjs/common';
import { Observable } from 'rxjs';
import { ConfigService } from '@nestjs/config';
import { PrismaClient, OrderStatus } from '@prisma/client';
import Redis from 'ioredis';
import { OAuth2Guard, RequireScopes } from '../auth/oauth2.guard';

@Controller('stream')
@UseGuards(OAuth2Guard)
export class StreamingController {
  private readonly logger = new Logger(StreamingController.name);
  private redis: Redis;
  private redisSub: Redis;
  private prisma: PrismaClient;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);
    this.redisSub = new Redis(redisUrl);
    this.prisma = new PrismaClient();
  }

  @Sse('orders')
  @RequireScopes('read_account')
  streamOrders(@Req() req: any): Observable<MessageEvent> {
    const userId = req.user.userId; // From authenticated OAuth2 token

    return new Observable(subscriber => {
      this.logger.log(`SSE orders stream connected for user: ${userId}`);

      // Send initial snapshot
      this.getOrdersSnapshot(userId).then(snapshot => {
        subscriber.next({
          data: JSON.stringify({ type: 'snapshot', orders: snapshot }),
        } as MessageEvent);
      });

      // Subscribe to Redis Pub/Sub for updates
      const channel = `user:${userId}:orders`;
      this.redisSub.subscribe(channel, (err: any) => {
        if (err) {
          this.logger.error(`Failed to subscribe to ${channel}:`, err);
        }
      });

      this.redisSub.on('message', (ch: string, message: string) => {
        if (ch === channel) {
          try {
            const orderUpdate = JSON.parse(message);
            subscriber.next({
              data: JSON.stringify({ type: 'update', order: orderUpdate }),
            } as MessageEvent);
          } catch (error) {
            this.logger.error('Error parsing order update:', error);
          }
        }
      });

      // Keep-alive ping every 5 seconds
      const pingInterval = setInterval(() => {
        subscriber.next({
          data: JSON.stringify({ type: 'ping' }),
        } as MessageEvent);
      }, 5000);

      // Cleanup on disconnect
      return () => {
        this.logger.log(`SSE orders stream disconnected for user: ${userId}`);
        clearInterval(pingInterval);
        this.redisSub.unsubscribe(channel);
      };
    });
  }

  @Sse('positions')
  @RequireScopes('read_account')
  streamPositions(@Req() req: any): Observable<MessageEvent> {
    const userId = req.user.userId; // From authenticated OAuth2 token

    return new Observable(subscriber => {
      this.logger.log(`SSE positions stream connected for user: ${userId}`);

      // Send initial snapshot
      this.getPositionsSnapshot(userId).then(snapshot => {
        subscriber.next({
          data: JSON.stringify({ type: 'snapshot', positions: snapshot }),
        } as MessageEvent);
      });

      // Subscribe to Redis Pub/Sub for updates
      const channel = `user:${userId}:positions`;
      this.redisSub.subscribe(channel, (err: any) => {
        if (err) {
          this.logger.error(`Failed to subscribe to ${channel}:`, err);
        }
      });

      this.redisSub.on('message', (ch: string, message: string) => {
        if (ch === channel) {
          try {
            const positionUpdate = JSON.parse(message);
            subscriber.next({
              data: JSON.stringify({ type: 'update', position: positionUpdate }),
            } as MessageEvent);
          } catch (error) {
            this.logger.error('Error parsing position update:', error);
          }
        }
      });

      // Keep-alive ping every 5 seconds
      const pingInterval = setInterval(() => {
        subscriber.next({
          data: JSON.stringify({ type: 'ping' }),
        } as MessageEvent);
      }, 5000);

      // Cleanup on disconnect
      return () => {
        this.logger.log(`SSE positions stream disconnected for user: ${userId}`);
        clearInterval(pingInterval);
        this.redisSub.unsubscribe(channel);
      };
    });
  }

  @Sse('balances')
  streamBalances(@Req() req: any): Observable<MessageEvent> {
    const userId = req.user.userId; // From authenticated OAuth2 token

    return new Observable(subscriber => {
      this.logger.log(`SSE balances stream connected for user: ${userId}`);

      // Send initial snapshot
      this.getBalancesSnapshot(userId).then(snapshot => {
        subscriber.next({
          data: JSON.stringify({ type: 'snapshot', balances: snapshot }),
        } as MessageEvent);
      });

      // Subscribe to Redis Pub/Sub for updates
      const channel = `user:${userId}:balances`;
      this.redisSub.subscribe(channel, (err: any) => {
        if (err) {
          this.logger.error(`Failed to subscribe to ${channel}:`, err);
        }
      });

      this.redisSub.on('message', (ch: string, message: string) => {
        if (ch === channel) {
          try {
            const balanceUpdate = JSON.parse(message);
            subscriber.next({
              data: JSON.stringify({ type: 'update', balance: balanceUpdate }),
            } as MessageEvent);
          } catch (error) {
            this.logger.error('Error parsing balance update:', error);
          }
        }
      });

      // Keep-alive ping every 5 seconds
      const pingInterval = setInterval(() => {
        subscriber.next({
          data: JSON.stringify({ type: 'ping' }),
        } as MessageEvent);
      }, 5000);

      // Cleanup on disconnect
      return () => {
        this.logger.log(`SSE balances stream disconnected for user: ${userId}`);
        clearInterval(pingInterval);
        this.redisSub.unsubscribe(channel);
      };
    });
  }

  private async getOrdersSnapshot(userId: string): Promise<any[]> {
    try {
      const orders = await this.prisma.order.findMany({
        where: {
          userId,
          status: { in: [OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED] },
        },
        include: { asset: true },
        orderBy: { createdAt: 'desc' },
      });

      return orders.map(order => ({
        orderId: order.id,
        symbol: order.asset.symbol,
        side: order.side.toLowerCase(),
        type: order.type.toLowerCase(),
        qty: parseFloat(order.quantity),
        filledQty: parseFloat(order.filledQuantity),
        price: order.price ? parseFloat(order.price) : undefined,
        avgPrice: order.avgFillPrice ? parseFloat(order.avgFillPrice) : undefined,
        status: order.status.toLowerCase(),
        createdAt: order.createdAt.getTime(),
        updatedAt: order.updatedAt.getTime(),
      }));
    } catch (error) {
      this.logger.error('Error fetching orders snapshot:', error);
      return [];
    }
  }

  private async getPositionsSnapshot(userId: string): Promise<any[]> {
    try {
      const positions = await this.prisma.position.findMany({
        where: { userId },
        include: { asset: true },
      });

      return positions.map(pos => ({
        symbol: pos.asset.symbol,
        side: pos.side.toLowerCase(),
        qty: parseFloat(pos.quantity),
        avgPrice: parseFloat(pos.entryPrice),
        unrealizedPl: parseFloat(pos.unrealizedPnL),
        realizedPl: parseFloat(pos.realizedPnL),
        leverage: pos.leverage,
        liquidationPrice: pos.liquidationPrice ? parseFloat(pos.liquidationPrice) : undefined,
      }));
    } catch (error) {
      this.logger.error('Error fetching positions snapshot:', error);
      return [];
    }
  }

  private async getBalancesSnapshot(userId: string): Promise<any[]> {
    try {
      const accounts = await this.prisma.account.findMany({
        where: { userId },
        include: { balances: true },
      });

      const balances: any[] = [];
      for (const account of accounts) {
        for (const balance of account.balances) {
          balances.push({
            currency: balance.currency,
            balance: parseFloat(balance.total),
            available: parseFloat(balance.available),
            locked: parseFloat(balance.locked),
          });
        }
      }

      return balances;
    } catch (error) {
      this.logger.error('Error fetching balances snapshot:', error);
      return [];
    }
  }

  async onModuleDestroy() {
    await this.redis.quit();
    await this.redisSub.quit();
    await this.prisma.$disconnect();
  }
}
