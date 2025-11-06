import { Logger, Inject, OnModuleInit } from '@nestjs/common';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, ClientKafka } from '@nestjs/microservices';
import prisma from '@trading-platform/database';
import { createOrderEvent, OrderApprovedEvent, OrderRejectedEvent, OrderCreatedEvent, KAFKA_TOPICS } from '@trading-platform/kafka-events';
import { Decimal } from 'decimal.js';
import Redis from 'ioredis';
import { MarginCalculatorService } from '../calculators/margin-calculator.service';

@Controller()
export class PreTradeCheckHandler implements OnModuleInit {
  private readonly logger = new Logger(PreTradeCheckHandler.name);
  private readonly redis: Redis;
  private readonly processedOrderIds: Set<string> = new Set();

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
    private readonly marginCalculator: MarginCalculatorService,
  ) {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  }

  async onModuleInit() {
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected');
  }

  @MessagePattern(KAFKA_TOPICS.ORDERS)
  async handleOrder(@Payload() message: any) {
    if (message.eventType !== 'ORDER_CREATED') {
      return;
    }
    const orderEvent = message as OrderCreatedEvent;
    const { orderId, userId, accountId, symbol, quantity, price } = orderEvent.data;

    // Idempotency check
    if (this.processedOrderIds.has(orderId)) {
      this.logger.debug(`Order ${orderId} already processed, skipping`);
      return;
    }

    this.logger.log(`Pre-trade check for order ${orderId}`);

    try {
      // Validate order exists in database
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { asset: true, account: true },
      });

      if (!order) {
        await this.rejectOrder(orderId, userId, 'Order not found in database', 'ORDER_NOT_FOUND');
        return;
      }

      // Check if symbol is enabled
      if (!order.asset.enabled) {
        await this.rejectOrder(orderId, userId, `Symbol ${symbol} is disabled`, 'SYMBOL_DISABLED');
        return;
      }

      // Check account status
      if (order.account.status !== 'ACTIVE') {
        await this.rejectOrder(orderId, userId, 'Account is not active', 'ACCOUNT_INACTIVE');
        return;
      }

      // Get current balance
      const balance = await prisma.balance.findFirst({
        where: {
          accountId: accountId,
          currency: 'USDT', // Default settlement currency
        },
      });

      if (!balance) {
        await this.rejectOrder(orderId, userId, 'Balance not found', 'NO_BALANCE');
        return;
      }

      // Determine leverage - use symbol's max leverage or default
      // In future, could be extended to read from account settings or order payload
      const symbolMaxLeverage = order.asset.maxLeverage || 20;
      const orderLeverage = symbolMaxLeverage; // Default to symbol max leverage

      // Validate leverage is within limits
      const orderQuantity = new Decimal(quantity);
      const orderPrice = price ? new Decimal(price) : await this.getMarkPrice(symbol);
      
      if (!orderPrice) {
        await this.rejectOrder(orderId, userId, 'Unable to determine price', 'PRICE_UNAVAILABLE');
        return;
      }

      const notional = orderQuantity.mul(orderPrice);

      // Check leverage tier limits
      const leverageTiers = await prisma.leverageTier.findMany({
        where: { assetId: order.assetId },
        orderBy: { minNotional: 'asc' },
      });

      const tier = this.findLeverageTier(leverageTiers, notional);
      if (!tier) {
        await this.rejectOrder(orderId, userId, 'No leverage tier available', 'NO_LEVERAGE_TIER');
        return;
      }

      if (orderLeverage > tier.maxLeverage) {
        await this.rejectOrder(
          orderId, 
          userId, 
          `Leverage ${orderLeverage} exceeds max ${tier.maxLeverage} for notional ${notional.toString()}`,
          'LEVERAGE_TOO_HIGH'
        );
        return;
      }

      // Calculate required initial margin
      const initialMargin = await this.marginCalculator.calculateInitialMargin(
        symbol,
        orderQuantity,
        orderPrice,
        orderLeverage,
      );

      // Calculate available margin
      const availableMargin = await this.marginCalculator.calculateAvailableMargin(
        userId,
        accountId,
        'USDT',
      );

      this.logger.debug(
        `Margin check for order ${orderId}: required=${initialMargin.toString()}, ` +
        `available=${availableMargin.toString()}`
      );

      // Check if sufficient margin
      if (availableMargin.lt(initialMargin)) {
        await this.rejectOrder(
          orderId,
          userId,
          `Insufficient margin: required ${initialMargin.toString()}, available ${availableMargin.toString()}`,
          'INSUFFICIENT_MARGIN'
        );
        return;
      }

      // Check position limits (max open positions per user)
      const openPositions = await prisma.position.count({
        where: { userId: userId },
      });

      const maxPositions = 50; // Configurable limit
      if (openPositions >= maxPositions) {
        await this.rejectOrder(
          orderId,
          userId,
          `Maximum open positions (${maxPositions}) reached`,
          'MAX_POSITIONS_REACHED'
        );
        return;
      }

      // All checks passed - approve order
      await this.approveOrder(orderId, userId, accountId, symbol);

      // Mark as processed
      this.processedOrderIds.add(orderId);
      
      // Clean up old processed IDs
      if (this.processedOrderIds.size > 10000) {
        const toDelete = Array.from(this.processedOrderIds).slice(0, 1000);
        toDelete.forEach(id => this.processedOrderIds.delete(id));
      }

    } catch (error: any) {
      this.logger.error(`Error in pre-trade check for order ${orderId}: ${error.message}`, error.stack);
      await this.rejectOrder(orderId, userId, 'Internal error during risk check', 'INTERNAL_ERROR');
    }
  }

  private async approveOrder(orderId: string, userId: string, accountId: string, symbol: string) {
    const event = createOrderEvent<OrderApprovedEvent>('ORDER_APPROVED', {
      orderId,
      userId,
      accountId,
      symbol,
      approvedAt: Date.now(),
    });

    // Only emit event - Order Service will update database
    this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, event);

    // Store approval in Redis for quick lookup
    await this.redis.setex(
      `order:approval:${orderId}`,
      3600, // 1 hour TTL
      JSON.stringify({ approved: true, timestamp: Date.now() })
    );

    this.logger.log(`Order ${orderId} APPROVED - event emitted`);
  }

  private async rejectOrder(orderId: string, userId: string, reason: string, code: string) {
    const event = createOrderEvent<OrderRejectedEvent>('ORDER_REJECTED', {
      orderId,
      userId,
      reason,
      code,
      rejectedAt: Date.now(),
    });

    // Only emit event - Order Service will update database
    this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, event);

    this.logger.warn(`Order ${orderId} REJECTED: ${reason} (${code}) - event emitted`);
  }

  private async getMarkPrice(symbol: string): Promise<Decimal | null> {
    try {
      const priceStr = await this.redis.get(`market:${symbol}:markPrice`);
      return priceStr ? new Decimal(priceStr) : null;
    } catch (error) {
      this.logger.error(`Error fetching mark price for ${symbol}:`, error);
      return null;
    }
  }

  private findLeverageTier(tiers: any[], notional: Decimal): any | null {
    if (!tiers || tiers.length === 0) {
      return null;
    }

    for (const tier of tiers) {
      const min = new Decimal(tier.minNotional);
      const max = new Decimal(tier.maxNotional);
      
      if (notional.gte(min) && notional.lt(max)) {
        return tier;
      }
    }

    // Return highest tier if notional exceeds all
    return tiers[tiers.length - 1];
  }

  async onModuleDestroy() {
    await this.kafkaClient.close();
    await this.redis.quit();
    this.logger.log('Kafka and Redis clients closed');
  }
}
