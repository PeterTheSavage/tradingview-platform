import { Injectable, Logger } from '@nestjs/common';
import prisma from '@trading-platform/database';
import Decimal from 'decimal.js';

@Injectable()
export class MarginCalculatorService {
  private readonly logger = new Logger(MarginCalculatorService.name);

  /**
   * Calculate initial margin required to open a position
   * Initial Margin = (Position Value / Leverage) + Trading Fee
   */
  async calculateInitialMargin(
    symbol: string,
    quantity: Decimal,
    price: Decimal,
    leverage: number,
  ): Promise<Decimal> {
    try {
      const asset = await prisma.asset.findUnique({
        where: { symbol },
        include: { leverageTiers: true },
      });

      if (!asset) {
        throw new Error(`Asset ${symbol} not found`);
      }

      // Position value (notional)
      const notional = quantity.mul(price);

      // Get leverage tier for this notional value
      const tier = this.findLeverageTier(asset.leverageTiers, notional);
      if (!tier) {
        throw new Error(`No leverage tier found for notional ${notional.toString()}`);
      }

      // Validate leverage is within allowed range
      if (leverage > tier.maxLeverage) {
        throw new Error(
          `Leverage ${leverage} exceeds max ${tier.maxLeverage} for notional ${notional.toString()}`
        );
      }

      // Initial margin = notional / leverage
      const baseMargin = notional.div(leverage);

      // Add trading fee (taker fee as worst case)
      const tradingFee = notional.mul(new Decimal(asset.takerFee));

      const initialMargin = baseMargin.add(tradingFee);

      this.logger.debug(
        `Initial margin for ${symbol}: notional=${notional}, leverage=${leverage}, ` +
        `baseMargin=${baseMargin}, fee=${tradingFee}, total=${initialMargin}`
      );

      return initialMargin;
    } catch (error) {
      this.logger.error(`Error calculating initial margin: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Calculate maintenance margin for a position
   * Maintenance Margin = Position Value * MMR
   */
  async calculateMaintenanceMargin(
    symbol: string,
    quantity: Decimal,
    markPrice: Decimal,
  ): Promise<Decimal> {
    try {
      const asset = await prisma.asset.findUnique({
        where: { symbol },
        include: { leverageTiers: true },
      });

      if (!asset) {
        throw new Error(`Asset ${symbol} not found`);
      }

      const notional = quantity.mul(markPrice);
      const tier = this.findLeverageTier(asset.leverageTiers, notional);
      
      if (!tier) {
        throw new Error(`No leverage tier found for notional ${notional.toString()}`);
      }

      const maintenanceMargin = notional.mul(new Decimal(tier.maintenanceMarginRate));

      this.logger.debug(
        `Maintenance margin for ${symbol}: notional=${notional}, ` +
        `MMR=${tier.maintenanceMarginRate}, maintenance=${maintenanceMargin}`
      );

      return maintenanceMargin;
    } catch (error) {
      this.logger.error(`Error calculating maintenance margin: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Calculate liquidation price for a position
   * For LONG: Liquidation Price = Entry Price * (1 - 1/Leverage + MMR)
   * For SHORT: Liquidation Price = Entry Price * (1 + 1/Leverage - MMR)
   */
  async calculateLiquidationPrice(
    symbol: string,
    side: 'LONG' | 'SHORT',
    quantity: Decimal,
    entryPrice: Decimal,
    leverage: number,
    margin: Decimal,
  ): Promise<Decimal | null> {
    try {
      const asset = await prisma.asset.findUnique({
        where: { symbol },
        include: { leverageTiers: true },
      });

      if (!asset) {
        throw new Error(`Asset ${symbol} not found`);
      }

      const notional = quantity.mul(entryPrice);
      const tier = this.findLeverageTier(asset.leverageTiers, notional);
      
      if (!tier) {
        return null;
      }

      const mmr = new Decimal(tier.maintenanceMarginRate);

      let liquidationPrice: Decimal;

      if (side === 'LONG') {
        // Liq Price = Entry * (1 - (Initial Margin - Maintenance Margin) / Notional)
        const marginDiff = margin.sub(notional.mul(mmr));
        liquidationPrice = entryPrice.mul(
          new Decimal(1).sub(marginDiff.div(notional))
        );
      } else {
        // SHORT
        const marginDiff = margin.sub(notional.mul(mmr));
        liquidationPrice = entryPrice.mul(
          new Decimal(1).add(marginDiff.div(notional))
        );
      }

      // Ensure liquidation price is positive
      if (liquidationPrice.lte(0)) {
        return new Decimal(0);
      }

      this.logger.debug(
        `Liquidation price for ${side} ${symbol}: entry=${entryPrice}, ` +
        `leverage=${leverage}, MMR=${mmr}, liqPrice=${liquidationPrice}`
      );

      return liquidationPrice;
    } catch (error) {
      this.logger.error(`Error calculating liquidation price: ${(error as Error).message}`);
      return null;
    }
  }

  /**
   * Calculate available margin (free collateral)
   */
  async calculateAvailableMargin(
    userId: string,
    accountId: string,
    currency: string = 'USDT',
  ): Promise<Decimal> {
    try {
      // Get balance
      const balance = await prisma.balance.findFirst({
        where: { 
          account: { userId, id: accountId },
          currency,
        },
      });

      if (!balance) {
        return new Decimal(0);
      }

      // Get all open positions for this account
      const positions = await prisma.position.findMany({
        where: { 
          userId,
          accountId,
        },
        include: { asset: true },
      });

      // Sum up margin used by positions
      let usedMargin = new Decimal(0);
      for (const position of positions) {
        usedMargin = usedMargin.add(new Decimal(position.margin));
      }

      // Available = Total Balance - Used Margin
      const availableMargin = new Decimal(balance.total).sub(usedMargin);

      this.logger.debug(
        `Available margin for user ${userId}: total=${balance.total}, ` +
        `used=${usedMargin}, available=${availableMargin}`
      );

      return availableMargin.gt(0) ? availableMargin : new Decimal(0);
    } catch (error) {
      this.logger.error(`Error calculating available margin: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Calculate margin ratio for a position
   * Margin Ratio = Maintenance Margin / (Margin Balance + Unrealized PnL)
   */
  calculateMarginRatio(
    maintenanceMargin: Decimal,
    marginBalance: Decimal,
    unrealizedPnL: Decimal,
  ): Decimal {
    const equity = marginBalance.add(unrealizedPnL);
    
    if (equity.lte(0)) {
      return new Decimal(1); // 100% - critical
    }

    return maintenanceMargin.div(equity);
  }

  /**
   * Find appropriate leverage tier for given notional value
   */
  private findLeverageTier(
    tiers: any[],
    notional: Decimal,
  ): any | null {
    if (!tiers || tiers.length === 0) {
      return null;
    }

    // Sort tiers by minNotional ascending
    const sortedTiers = [...tiers].sort((a, b) => 
      new Decimal(a.minNotional).sub(new Decimal(b.minNotional)).toNumber()
    );

    // Find tier where minNotional <= notional < maxNotional
    for (const tier of sortedTiers) {
      const min = new Decimal(tier.minNotional);
      const max = new Decimal(tier.maxNotional);
      
      if (notional.gte(min) && notional.lt(max)) {
        return tier;
      }
    }

    // If notional exceeds all tiers, return the highest tier
    return sortedTiers[sortedTiers.length - 1];
  }

  // No disconnect needed - shared prisma instance handles lifecycle
}
