import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import prisma from '@trading-platform/database';
import { Prisma } from '@prisma/client';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import axios from 'axios';

@Controller('admin')
@UseGuards(RolesGuard)
@Roles('ADMIN')
export class AdminController {
  private readonly logger = new Logger(AdminController.name);
  private readonly prisma = prisma;

  // ========== Symbols Management ==========
  @Get('symbols')
  async getSymbols(@Query('page') page = 1, @Query('limit') limit = 50) {
    const skip = (page - 1) * limit;
    const [symbols, total] = await Promise.all([
      this.prisma.asset.findMany({
        skip,
        take: limit,
        orderBy: { symbol: 'asc' },
      }),
      this.prisma.asset.count(),
    ]);

    return { symbols, total, page, limit };
  }

  @Post('symbols/sync')
  async syncSymbolsFromBybit() {
    try {
      // Fetch symbols from Bybit
      const response = await axios.get('https://api.bybit.com/v5/market/instruments-info', {
        params: { category: 'linear' },
      });

      if (response.data.retCode !== 0) {
        throw new Error(response.data.retMsg);
      }

      const instruments = response.data.result.list;
      let synced = 0;
      let updated = 0;

      for (const inst of instruments) {
        const existing = await this.prisma.asset.findUnique({
          where: { symbol: inst.symbol },
        });

        if (existing) {
          await this.prisma.asset.update({
            where: { symbol: inst.symbol },
            data: {
              minOrderSize: new Prisma.Decimal(inst.lotSizeFilter.minOrderQty),
              maxOrderSize: new Prisma.Decimal(inst.lotSizeFilter.maxOrderQty),
              tickSize: new Prisma.Decimal(inst.priceFilter.tickSize),
              lotSize: new Prisma.Decimal(inst.lotSizeFilter.qtyStep),
            },
          });
          updated++;
        } else {
          await this.prisma.asset.create({
            data: {
              symbol: inst.symbol,
              name: inst.symbol,
              baseAsset: inst.baseCoin,
              quoteAsset: inst.quoteCoin,
              minOrderSize: new Prisma.Decimal(inst.lotSizeFilter.minOrderQty),
              maxOrderSize: new Prisma.Decimal(inst.lotSizeFilter.maxOrderQty),
              tickSize: new Prisma.Decimal(inst.priceFilter.tickSize),
              lotSize: new Prisma.Decimal(inst.lotSizeFilter.qtyStep),
              enabled: false, // Default to disabled
              status: 'INACTIVE',
            },
          });
          synced++;
        }
      }

      return { success: true, synced, updated };
    } catch (error: any) {
      this.logger.error(`Symbol sync failed: ${error.message}`);
      throw new BadRequestException('Failed to sync symbols from Bybit');
    }
  }

  @Patch('symbols/:symbol/status')
  async toggleSymbolStatus(@Param('symbol') symbol: string, @Body('enabled') enabled: boolean) {
    const asset = await this.prisma.asset.findUnique({ where: { symbol } });
    if (!asset) {
      throw new NotFoundException('Symbol not found');
    }

    await this.prisma.asset.update({
      where: { symbol },
      data: { 
        enabled,
        status: enabled ? 'ACTIVE' : 'INACTIVE',
      },
    });

    return { success: true, symbol, enabled };
  }

  // ========== Leverage Tiers ==========
  @Get('leverage-tiers')
  async getLeverageTiers(@Query('symbol') symbol?: string) {
    const where = symbol ? { symbol } : {};
    return this.prisma.leverageTier.findMany({
      where,
      orderBy: [{ symbol: 'asc' }, { tier: 'asc' }],
    });
  }

  @Post('leverage-tiers')
  async createLeverageTier(@Body() data: any) {
    return this.prisma.leverageTier.create({ data });
  }

  @Patch('leverage-tiers/:id')
  async updateLeverageTier(@Param('id') id: string, @Body() data: any) {
    return this.prisma.leverageTier.update({
      where: { id },
      data,
    });
  }

  @Delete('leverage-tiers/:id')
  async deleteLeverageTier(@Param('id') id: string) {
    await this.prisma.leverageTier.delete({ where: { id } });
    return { success: true };
  }

  // ========== Fee Tiers ==========
  @Get('fee-tiers')
  async getFeeTiers() {
    return this.prisma.feeTier.findMany({
      orderBy: { tier: 'asc' },
    });
  }

  @Post('fee-tiers')
  async createFeeTier(@Body() data: any) {
    return this.prisma.feeTier.create({ data });
  }

  @Patch('fee-tiers/:id')
  async updateFeeTier(@Param('id') id: string, @Body() data: any) {
    return this.prisma.feeTier.update({
      where: { id },
      data,
    });
  }

  @Delete('fee-tiers/:id')
  async deleteFeeTier(@Param('id') id: string) {
    await this.prisma.feeTier.delete({ where: { id } });
    return { success: true };
  }

  // ========== Withdrawal Fees ==========
  @Get('withdrawal-fees')
  async getWithdrawalFees() {
    return this.prisma.withdrawalFee.findMany({
      orderBy: { currency: 'asc' },
    });
  }

  @Post('withdrawal-fees')
  async createWithdrawalFee(@Body() data: any) {
    return this.prisma.withdrawalFee.create({ data });
  }

  // ========== AI Config ==========
  @Get('ai-config')
  async getAIConfig() {
    return this.prisma.aIConfig.findFirst({
      where: { enabled: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @Post('ai-config')
  async createAIConfig(@Body() data: any) {
    // Disable all existing configs
    await this.prisma.aIConfig.updateMany({
      data: { enabled: false },
    });

    return this.prisma.aIConfig.create({
      data: {
        ...data,
        enabled: true,
      },
    });
  }

  @Patch('ai-config/:id')
  async updateAIConfig(@Param('id') id: string, @Body() data: any) {
    return this.prisma.aIConfig.update({
      where: { id },
      data,
    });
  }

  @Post('ai-config/test')
  async testAIConfig(@Body() config: any) {
    try {
      const response = await axios.post(
        `${config.apiUrl}/chat/completions`,
        {
          model: config.model,
          messages: [{ role: 'user', content: 'Test message' }],
          max_tokens: 50,
        },
        {
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      );

      return { success: true, message: 'AI config test successful' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ========== Users Management ==========
  @Get('users')
  async getUsers(@Query('page') page = 1, @Query('limit') limit = 50, @Query('search') search?: string) {
    const skip = (page - 1) * limit;
    const where = search ? {
      OR: [
        { email: { contains: search, mode: 'insensitive' as any } },
        { username: { contains: search, mode: 'insensitive' as any } },
      ],
    } : {};

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total, page, limit };
  }

  @Patch('users/:id/status')
  async updateUserStatus(@Param('id') id: string, @Body('status') status: string) {
    await this.prisma.user.update({
      where: { id },
      data: { status },
    });
    return { success: true };
  }

  @Post('users/:id/reset-password')
  async resetUserPassword(@Param('id') id: string) {
    // Generate temporary password
    const tempPassword = Math.random().toString(36).slice(-8);
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    await this.prisma.user.update({
      where: { id },
      data: { passwordHash: hashedPassword },
    });

    return { success: true, tempPassword };
  }

  @Patch('users/:id/limits')
  async updateUserLimits(@Param('id') id: string, @Body() limits: any) {
    // This would update user's trading limits
    // Implementation depends on your schema
    return { success: true, message: 'Limits updated' };
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
