import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@trading-platform/database';
import Decimal from 'decimal.js';
import Redis from 'ioredis';

@Injectable()
export class PnLCalculatorService {
  private readonly logger = new Logger(PnLCalculatorService.name);
  private prisma = new PrismaClient();
  private redis: Redis;

  constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.redis = new Redis(redisUrl);

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  /**
   * Calculate unrealized PnL for a position
   * Long: (Mark Price - Entry Price) * Quantity
   * Short: (Entry Price - Mark Price) * Quantity
   */
  calculateUnrealizedPnL(
    side: 'LONG' | 'SHORT',
    entryPrice: Decimal,
    markPrice: Decimal,
    quantity: Decimal
  ): Decimal {
    if (side === 'LONG') {
      return markPrice.sub(entryPrice).mul(quantity);
    } else {
      return entryPrice.sub(markPrice).mul(quantity);
    }
  }

  /**
   * Calculate unrealized PnL percentage
   */
  calculateUnrealizedPnLPercent(unrealizedPnL: Decimal, notional: Decimal): Decimal {
    if (notional.eq(0)) {
      return new Decimal(0);
    }
    return unrealizedPnL.div(notional).mul(100);
  }

  /**
   * Calculate realized PnL using FIFO (First In, First Out) method
   * This is a simplified version - in production, you'd track individual lots
   */
  async calculateRealizedPnL(
    userId: string,
    accountId: string,
    symbol: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<Decimal> {
    try {
      const asset = await this.prisma.asset.findUnique({
        where: { symbol },
      });

      if (!asset) {
        throw new Error(`Asset ${symbol} not found`);
      }

      const whereClause: any = {
        userId,
        accountId,
        assetId: asset.id,
        realizedPnL: { not: null },
      };

      if (startDate || endDate) {
        whereClause.occurredAt = {};
        if (startDate) whereClause.occurredAt.gte = startDate;
        if (endDate) whereClause.occurredAt.lte = endDate;
      }

      const trades = await this.prisma.trade.findMany({
        where: whereClause,
        orderBy: { occurredAt: 'asc' },
      });

      let totalRealizedPnL = new Decimal(0);

      for (const trade of trades) {
        if (trade.realizedPnL) {
          totalRealizedPnL = totalRealizedPnL.add(new Decimal(trade.realizedPnL));
        }
      }

      return totalRealizedPnL;
    } catch (error: any) {
      this.logger.error(`Error calculating realized PnL: ${error.message}`);
      throw error;
    }
  }

  /**
   * Calculate ROI (Return on Investment) for a position
   * ROI = (Realized PnL + Unrealized PnL) / Initial Margin * 100
   */
  calculateROI(
    realizedPnL: Decimal,
    unrealizedPnL: Decimal,
    initialMargin: Decimal
  ): Decimal {
    if (initialMargin.eq(0)) {
      return new Decimal(0);
    }

    const totalPnL = realizedPnL.add(unrealizedPnL);
    return totalPnL.div(initialMargin).mul(100);
  }

  /**
   * Calculate total PnL for a user across all positions
   */
  async calculateTotalPnL(userId: string, accountId?: string): Promise<{
    totalRealizedPnL: Decimal;
    totalUnrealizedPnL: Decimal;
    totalPnL: Decimal;
  }> {
    try {
      const whereClause: any = { userId };
      if (accountId) {
        whereClause.accountId = accountId;
      }

      const positions = await this.prisma.position.findMany({
        where: whereClause,
        include: { asset: true },
      });

      let totalRealizedPnL = new Decimal(0);
      let totalUnrealizedPnL = new Decimal(0);

      for (const position of positions) {
        totalRealizedPnL = totalRealizedPnL.add(new Decimal(position.realizedPnL));
        
        // Get current mark price from Redis
        const markPriceStr = await this.redis.get(`market:${position.asset.symbol}:markPrice`);
        if (markPriceStr) {
          const markPrice = new Decimal(markPriceStr);
          const entryPrice = new Decimal(position.entryPrice);
          const quantity = new Decimal(position.quantity);

          const unrealizedPnL = this.calculateUnrealizedPnL(
            position.side as 'LONG' | 'SHORT',
            entryPrice,
            markPrice,
            quantity
          );

          totalUnrealizedPnL = totalUnrealizedPnL.add(unrealizedPnL);
        } else {
          // Fallback to stored unrealized PnL
          totalUnrealizedPnL = totalUnrealizedPnL.add(new Decimal(position.unrealizedPnL));
        }
      }

      const totalPnL = totalRealizedPnL.add(totalUnrealizedPnL);

      this.logger.debug(
        `Total PnL for user ${userId}: realized=${totalRealizedPnL.toFixed(2)}, ` +
        `unrealized=${totalUnrealizedPnL.toFixed(2)}, total=${totalPnL.toFixed(2)}`
      );

      return {
        totalRealizedPnL,
        totalUnrealizedPnL,
        totalPnL,
      };
    } catch (error: any) {
      this.logger.error(`Error calculating total PnL: ${error.message}`);
      throw error;
    }
  }

  /**
   * Calculate funding payment for perpetual contracts
   * Funding = Position Value * Funding Rate
   */
  calculateFundingPayment(
    quantity: Decimal,
    markPrice: Decimal,
    fundingRate: Decimal
  ): Decimal {
    const positionValue = quantity.mul(markPrice);
    return positionValue.mul(fundingRate);
  }

  /**
   * Calculate total trading fees for a user
   */
  async calculateTotalFees(
    userId: string,
    accountId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<Decimal> {
    try {
      const whereClause: any = {
        userId,
        accountId,
      };

      if (startDate || endDate) {
        whereClause.occurredAt = {};
        if (startDate) whereClause.occurredAt.gte = startDate;
        if (endDate) whereClause.occurredAt.lte = endDate;
      }

      const trades = await this.prisma.trade.findMany({
        where: whereClause,
      });

      let totalFees = new Decimal(0);

      for (const trade of trades) {
        totalFees = totalFees.add(new Decimal(trade.fee));
      }

      return totalFees;
    } catch (error: any) {
      this.logger.error(`Error calculating total fees: ${error.message}`);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
    await this.redis.quit();
  }
}
