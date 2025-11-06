import { Injectable, Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { EventPattern, Ctx, Payload, ClientKafka } from '@nestjs/microservices';
import { BybitClientService } from '../bybit-client.service';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { KAFKA_TOPICS, createOrderEvent, OrderAcceptedEvent, OrderRejectedEvent, OrderCancelledEvent } from '@trading-platform/kafka-events';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class OrderRoutingHandler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderRoutingHandler.name);
  private redis: Redis;
  private prisma: PrismaClient;

  constructor(
    private readonly bybitClient: BybitClientService,
    private readonly configService: ConfigService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    // Initialize Redis for order mapping storage
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl, {
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });
    this.prisma = new PrismaClient();

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  async onModuleInit() {
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected for event publishing');
  }

  async onModuleDestroy() {
    await this.redis.quit();
    this.logger.log('Redis connection closed');
  }

  @EventPattern(KAFKA_TOPICS.ORDERS)
  async handleOrderEvent(@Payload() data: any) {
    if (data.eventType !== 'ORDER_APPROVED') {
      return;
    }

    const { orderId, userId, accountId, symbol } = data.data;

    // Fetch full order details from DB
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
        this.logger.error(`Order ${orderId} not found in database for routing.`);
        return;
    }

    const orderData = {
        ...order,
        userId,
        accountId,
        symbol,
        orderId,
        quantity: order.quantity.toString(),
        price: order.price?.toString(),
        type: order.type,
        side: order.side,
        timeInForce: order.timeInForce
    }

    return await this.createOrder(orderData);
  }

  private async createOrder(data: any): Promise<any> {
    this.logger.log(`Routing order to Bybit: ${JSON.stringify(data)}`);

    try {
      const bybitParams = {
        category: 'linear',
        symbol: data.symbol,
        side: data.side,
        orderType: this.mapOrderType(data.type),
        qty: data.quantity,
        price: data.price,
        timeInForce: data.timeInForce || 'GTC',
        orderLinkId: data.orderId, // Use internal order ID as client order ID
      };

      const result = await this.bybitClient.placeOrder(bybitParams);

      if (result.retCode === 0 && result.result) {
        const venueOrderId = result.result.orderId;

        // Store mapping: internal orderId <-> venue orderId with full user context
        await this.storeOrderMapping(data.orderId, venueOrderId, data.userId, data.accountId, data.symbol);

        // Emit ORDER_ACCEPTED event
        const acceptedEvent = createOrderEvent<OrderAcceptedEvent>('ORDER_ACCEPTED', {
          orderId: data.orderId,
          venueOrderId: venueOrderId,
          userId: data.userId,
          acceptedAt: Date.now(),
        });

        this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, acceptedEvent);
        this.logger.log(`Order accepted by Bybit: ${venueOrderId}`);

        return result;
      } else {
        // Bybit returned error
        await this.emitOrderRejected(data.orderId, result.retMsg, result.retCode, data.userId);
        throw new Error(`Bybit rejected order: ${result.retMsg}`);
      }
    } catch (error: any) {
      this.logger.error('Order routing failed:', error);
      
      // Extract error code and message
      const errorMsg = error.message || 'Unknown error';
      const errorCode = this.extractBybitErrorCode(errorMsg);

      await this.emitOrderRejected(data.orderId, errorMsg, errorCode, data.userId);
      throw error;
    }
  }

  private async cancelOrder(data: any): Promise<any> {
    try {
      // Retrieve venue order ID from Redis mapping
      const venueOrderId = await this.getVenueOrderId(data.orderId);
      
      if (!venueOrderId) {
        throw new Error('Venue order ID not found in mapping');
      }

      const result = await this.bybitClient.cancelOrder(venueOrderId, data.symbol);

      if (result.retCode === 0) {
        // Emit ORDER_CANCELLED event on unified ORDERS topic
        const cancelledEvent = createOrderEvent<OrderCancelledEvent>('ORDER_CANCELLED', {
          orderId: data.orderId,
          venueOrderId: venueOrderId,
          userId: data.userId || null,
          reason: data.reason || 'USER_REQUEST',
          cancelledAt: Date.now(),
        });

        this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, cancelledEvent);
        this.logger.log(`Order cancelled successfully: ${data.orderId} (venue: ${venueOrderId})`);
      } else {
        // Emit cancellation failure on ORDERS topic
        const failedEvent = createOrderEvent<OrderRejectedEvent>('ORDER_REJECTED', {
          orderId: data.orderId,
          userId: data.userId || 'unknown',
          reason: `Cancel failed: ${result.retMsg}`,
          code: String(result.retCode),
          rejectedAt: Date.now(),
        });
        this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, failedEvent);
      }

      return result;
    } catch (error) {
      this.logger.error('Order cancellation failed:', error);
      // Emit failure event on unified topic
      const failedEvent = createOrderEvent<OrderRejectedEvent>('ORDER_REJECTED', {
        orderId: data.orderId,
        userId: data.userId || 'unknown',
        reason: `Cancel error: ${(error as Error).message}`,
        code: 'CANCEL_ERROR',
        rejectedAt: Date.now(),
      });
      this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, failedEvent);
      throw error;
    }
  }

  private async modifyOrder(data: any): Promise<any> {
    // Check if Bybit supports amend API (available for some order types)
    // For now, implement idempotent modify with clientOrderId
    this.logger.log(`Modifying order ${data.orderId} (idempotent amend)`);
    
    try {
      // First, check if modify has already been processed
      const modifyKey = `modify:${data.orderId}:${data.modifyRequestId || Date.now()}`;
      const alreadyProcessed = await this.redis.get(modifyKey);
      
      if (alreadyProcessed) {
        this.logger.log(`Modify request already processed: ${modifyKey}`);
        return JSON.parse(alreadyProcessed);
      }

      const venueOrderId = await this.getVenueOrderId(data.orderId);
      
      if (!venueOrderId) {
        throw new Error('Venue order ID not found in mapping');
      }

      // Try amend API first (if available)
      try {
        const amendParams = {
          category: 'linear',
          symbol: data.symbol,
          orderId: venueOrderId,
          qty: data.quantity,
          price: data.price,
        };

        const result = await this.bybitClient.amendOrder(amendParams);
        
        // Cache result for idempotency (24 hour TTL)
        await this.redis.setex(modifyKey, 86400, JSON.stringify(result));
        
        this.logger.log(`Order amended successfully: ${data.orderId}`);
        return result;
      } catch (amendError: any) {
        // If amend not supported or fails, fall back to cancel+replace
        this.logger.warn(`Amend failed, falling back to cancel+replace: ${amendError.message}`);
        
        await this.cancelOrder(data);
        const result = await this.createOrder({ 
          ...data, 
          quantity: data.quantity,
          price: data.price,
        });
        
        // Cache result
        await this.redis.setex(modifyKey, 86400, JSON.stringify(result));
        
        return result;
      }
    } catch (error) {
      this.logger.error('Order modification failed:', error);
      throw error;
    }
  }

  private async storeOrderMapping(orderId: string, venueOrderId: string, userId?: string, accountId?: string, symbol?: string): Promise<void> {
    // Store bidirectional mapping with full data and 7-day TTL
    const ttl = 604800; // 7 days
    const mappingData = JSON.stringify({ venueOrderId, userId, accountId, symbol });
    await this.redis.setex(`order:internal:${orderId}`, ttl, mappingData);
    const reverseData = JSON.stringify({ orderId, userId, accountId, symbol });
    await this.redis.setex(`order:venue:${venueOrderId}`, ttl, reverseData);
  }

  private async getVenueOrderId(orderId: string): Promise<string | null> {
    const data = await this.redis.get(`order:internal:${orderId}`);
    if (!data) return null;
    try {
      const parsed = JSON.parse(data);
      return parsed.venueOrderId;
    } catch {
      return data; // fallback for old string format
    }
  }

  private async emitOrderRejected(orderId: string, reason: string, code: string | number, userId: string): Promise<void> {
    const rejectedEvent = createOrderEvent<OrderRejectedEvent>('ORDER_REJECTED', {
      orderId: orderId,
      userId: userId,
      reason: reason,
      code: String(code),
      rejectedAt: Date.now(),
    });

    this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, rejectedEvent);
    this.logger.log(`Order rejected: ${orderId} - ${reason} (code: ${code})`);
  }

  private extractBybitErrorCode(errorMsg: string): string {
    // Extract code from "BYBIT_ERROR_10001: ..." format
    const match = errorMsg.match(/BYBIT_ERROR_(\d+)/);
    return match ? match[1] : 'UNKNOWN';
  }

  private mapOrderType(type: string): string {
    const typeMap: Record<string, string> = {
      MARKET: 'Market',
      LIMIT: 'Limit',
      STOP: 'Market',
      STOP_LIMIT: 'Limit',
    };
    return typeMap[type] || 'Limit';
  }
}
