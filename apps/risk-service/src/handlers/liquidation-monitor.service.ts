import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import prisma from '@trading-platform/database';
import { ClientKafka } from '@nestjs/microservices';
import Decimal from 'decimal.js';
import { MarginCalculatorService } from '../calculators/margin-calculator.service';
import Redis from 'ioredis';

interface LiquidationEvent {
  eventType: 'LIQUIDATION_TRIGGERED';
  eventId: string;
  timestamp: number;
  version: string;
  data: {
    positionId: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: string;
    quantity: string;
    entryPrice: string;
    markPrice: string;
    liquidationPrice: string;
    marginRatio: string;
    triggeredAt: number;
  };
}

@Injectable()
export class LiquidationMonitorService {
  private readonly logger = new Logger(LiquidationMonitorService.name);
  private redis: Redis;
  private isRunning = false;

  constructor(
    private readonly marginCalculator: MarginCalculatorService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.redis = new Redis(redisUrl);

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  // Run every 5 seconds
  @Cron('*/5 * * * * *')
  async scanPositions() {
    if (this.isRunning) {
      this.logger.debug('Previous scan still running, skipping...');
      return;
    }

    this.isRunning = true;

    try {
      // Get all open positions
      const positions = await prisma.position.findMany({
        where: {
          // Only check open positions
          quantity: { gt: 0 },
        },
        include: {
          asset: true,
          account: true,
        },
        take: 1000, // Process in batches
      });

      if (positions.length === 0) {
        return;
      }

      this.logger.debug(`Scanning ${positions.length} positions for liquidation risk`);

      let liquidationCount = 0;

      for (const position of positions) {
        try {
          await this.checkPosition(position);
        } catch (error: any) {
          this.logger.error(
            `Error checking position ${position.id}: ${error.message}`,
            error.stack
          );
        }
      }

      if (liquidationCount > 0) {
        this.logger.warn(`Triggered ${liquidationCount} liquidations in this scan`);
      }

    } catch (error: any) {
      this.logger.error(`Error in liquidation scan: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  private async checkPosition(position: any) {
    const symbol = position.asset.symbol;

    // Get current mark price from Redis
    const markPriceStr = await this.redis.get(`market:${symbol}:markPrice`);
    if (!markPriceStr) {
      this.logger.debug(`No mark price available for ${symbol}, skipping`);
      return;
    }

    const markPrice = new Decimal(markPriceStr);
    const quantity = new Decimal(position.quantity);
    const entryPrice = new Decimal(position.entryPrice);
    const margin = new Decimal(position.margin);

    // Calculate unrealized PnL
    let unrealizedPnL: Decimal;
    if (position.side === 'LONG') {
      unrealizedPnL = markPrice.sub(entryPrice).mul(quantity);
    } else {
      unrealizedPnL = entryPrice.sub(markPrice).mul(quantity);
    }

    // Calculate maintenance margin
    const maintenanceMargin = await this.marginCalculator.calculateMaintenanceMargin(
      symbol,
      quantity,
      markPrice,
    );

    // Calculate margin ratio
    const equity = margin.add(unrealizedPnL);
    const marginRatio = this.marginCalculator.calculateMarginRatio(
      maintenanceMargin,
      margin,
      unrealizedPnL,
    );

    // Update position with latest values
    await prisma.position.update({
      where: { id: position.id },
      data: {
        markPrice: markPrice.toFixed(8),
        unrealizedPnL: unrealizedPnL.toFixed(8),
        marginRatio: marginRatio.toFixed(6),
        maintenanceMargin: maintenanceMargin.toFixed(8),
      },
    });

    // Check if position should be liquidated
    // Liquidation occurs when margin ratio >= 100% (or equity <= maintenance margin)
    if (marginRatio.gte(1) || equity.lte(maintenanceMargin)) {
      this.logger.warn(
        `Position ${position.id} (${symbol}) reached liquidation threshold: ` +
        `marginRatio=${marginRatio.mul(100).toFixed(2)}%, equity=${equity.toFixed(2)}, ` +
        `maintenanceMargin=${maintenanceMargin.toFixed(2)}`
      );

      await this.triggerLiquidation(position, markPrice, marginRatio);
    } else if (marginRatio.gte(0.8)) {
      // Warning threshold at 80%
      this.logger.warn(
        `Position ${position.id} (${symbol}) approaching liquidation: ` +
        `marginRatio=${marginRatio.mul(100).toFixed(2)}%`
      );
      
      // Could send notification to user here
    }
  }

  private async triggerLiquidation(position: any, markPrice: Decimal, marginRatio: Decimal) {
    try {
      const liquidationEvent: LiquidationEvent = {
        eventType: 'LIQUIDATION_TRIGGERED',
        eventId: `liq-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        version: '1.0.0',
        data: {
          positionId: position.id,
          userId: position.userId,
          accountId: position.accountId,
          symbol: position.asset.symbol,
          side: position.side,
          quantity: position.quantity.toString(),
          entryPrice: position.entryPrice.toString(),
          markPrice: markPrice.toString(),
          liquidationPrice: position.liquidationPrice?.toString() || '0',
          marginRatio: marginRatio.toString(),
          triggeredAt: Date.now(),
        },
      };

      // Emit liquidation event to Kafka
      this.kafkaClient.emit('risk-events', liquidationEvent);

      // Create a market order to close the position
      // This would typically be handled by a separate liquidation engine
      const closeOrderId = `liq-${Date.now()}-${position.id}`;
      
      await prisma.order.create({
        data: {
          id: closeOrderId,
          userId: position.userId,
          accountId: position.accountId,
          assetId: position.assetId,
          side: position.side === 'LONG' ? 'SELL' : 'BUY',
          type: 'MARKET',
          status: 'NEW',
          quantity: position.quantity,
          reduceOnly: true,
          timeInForce: 'IOC',
        },
      });

      // Emit order creation event
      this.kafkaClient.emit('orders', {
        action: 'CREATE',
        orderId: closeOrderId,
        userId: position.userId,
        accountId: position.accountId,
        symbol: position.asset.symbol,
        side: position.side === 'LONG' ? 'SELL' : 'BUY',
        type: 'MARKET',
        quantity: position.quantity.toString(),
        reduceOnly: true,
        source: 'liquidation',
        timestamp: Date.now(),
      });

      // Update position status (could add a liquidating flag)
      await prisma.position.update({
        where: { id: position.id },
        data: {
          // Could add a status field to track liquidating positions
          updatedAt: new Date(),
        },
      });

      // Notify via Redis pub/sub for real-time updates
      await this.redis.publish(
        `user:${position.userId}:liquidations`,
        JSON.stringify({
          type: 'liquidation',
          position: position.id,
          symbol: position.asset.symbol,
          timestamp: Date.now(),
        })
      );

      this.logger.error(
        `LIQUIDATION: Position ${position.id} for user ${position.userId}, ` +
        `symbol ${position.asset.symbol}, close order ${closeOrderId} created`
      );

    } catch (error: any) {
      this.logger.error(
        `Failed to trigger liquidation for position ${position.id}: ${error.message}`,
        error.stack
      );
    }
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
