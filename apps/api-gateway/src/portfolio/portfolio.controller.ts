import { Controller, Get, Post, Param, UseGuards, Req, Logger, NotFoundException } from '@nestjs/common';
import prisma from '@trading-platform/database';
import Decimal from 'decimal.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// Define types locally since they're not exported from @prisma/client
interface Position {
  id: string;
  userId: string;
  accountId: string;
  assetId: string;
  side: string;
  quantity: any; // Decimal from Prisma
  entryPrice: any; // Decimal from Prisma
  markPrice?: any; // Decimal from Prisma
  liquidationPrice?: any; // Decimal from Prisma
  leverage: number;
  unrealizedPnL: any; // Decimal from Prisma
  maintenanceMargin: any; // Decimal from Prisma
  marginRatio: any; // Decimal from Prisma
  updatedAt: Date;
  asset: {
    symbol: string;
  };
}

interface Balance {
  id: string;
  accountId: string;
  currency: string;
  available: any; // Decimal from Prisma
  locked: any; // Decimal from Prisma
  total: any; // Decimal from Prisma
}

@Controller()
@UseGuards(JwtAuthGuard)
export class PortfolioController {
  private readonly logger = new Logger(PortfolioController.name);
  private readonly prisma = prisma;

  @Get('positions')
  async getPositions(@Req() req: any) {
    const userId = req.user?.sub || req.user?.userId;
    
    if (!userId) {
      throw new NotFoundException('User not authenticated');
    }

    const positions = await this.prisma.position.findMany({
      where: { userId },
      include: { asset: true },
      orderBy: { updatedAt: 'desc' },
    });

    return positions.map((pos: Position) => ({
      id: pos.id,
      symbol: pos.asset.symbol,
      side: pos.side,
      size: pos.quantity.toString(),
      entryPrice: pos.entryPrice.toString(),
      markPrice: pos.markPrice?.toString(),
      liquidationPrice: pos.liquidationPrice?.toString(),
      unrealizedPnl: pos.unrealizedPnL.toString(),
      unrealizedPnlPercent: pos.unrealizedPnL && pos.entryPrice && pos.quantity 
        ? new Decimal(pos.unrealizedPnL).div(new Decimal(pos.entryPrice).mul(new Decimal(pos.quantity))).mul(100).toString()
        : '0',
      leverage: pos.leverage,
    }));
  }

  @Get('balances')
  async getBalances(@Req() req: any) {
    const userId = req.user?.sub || req.user?.userId;
    
    if (!userId) {
      throw new NotFoundException('User not authenticated');
    }

    // Get user's account first
    const account = await this.prisma.account.findFirst({
      where: { userId },
    });

    if (!account) {
      throw new NotFoundException('No account found for user');
    }

    const balances = await this.prisma.balance.findMany({
      where: { accountId: account.id },
      orderBy: { currency: 'asc' },
    });

    return balances.map((bal: Balance) => ({
      currency: bal.currency,
      available: bal.available.toString(),
      locked: bal.locked.toString(),
      total: bal.total.toString(),
    }));
  }

  @Post('positions/:id/close')
  async closePosition(@Param('id') positionId: string, @Req() req: any) {
    const userId = req.user?.sub || req.user?.userId;
    
    if (!userId) {
      throw new NotFoundException('User not authenticated');
    }

    // Find position
    const position = await this.prisma.position.findFirst({
      where: { id: positionId, userId },
    });

    if (!position) {
      throw new NotFoundException('Position not found');
    }

    if (position.quantity.toString() === '0') {
      throw new NotFoundException('Position is already closed');
    }

    // Create market order to close position
    // This would typically emit to Kafka for order routing
    // For now, return success
    this.logger.log(`Closing position ${positionId} for user ${userId}`);

    return {
      success: true,
      message: 'Close order submitted',
      positionId,
    };
  }
}
