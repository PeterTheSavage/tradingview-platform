import { Controller, Get, Param, Query, Logger, BadRequestException } from '@nestjs/common';
import prisma from '@trading-platform/database';
import { IsString, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import axios from 'axios';

class CandlesQueryDto {
  @IsOptional()
  @IsString()
  interval?: string = '1'; // Default to 1 minute

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number = 100;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  startTime?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  endTime?: number;
}

@Controller('market')
export class MarketsController {
  private readonly logger = new Logger(MarketsController.name);
  private readonly prisma = prisma;

  @Get('markets')
  async getMarkets() {
    // Get all active assets
    const assets = await prisma.asset.findMany({
      where: { enabled: true },
      select: { 
        symbol: true, 
        name: true, 
        baseCoin: true, 
        quoteCoin: true 
      },
      orderBy: { symbol: 'asc' },
    });

    return assets;
  }

  @Get('candles/:symbol')
  async getCandles(@Param('symbol') symbol: string, @Query() query: CandlesQueryDto) {
    this.logger.log(`Fetching candles for ${symbol} with interval ${query.interval}`);

    const interval = query.interval ?? '1';

    // Validate interval
    const validIntervals = ['1', '3', '5', '15', '30', '60', '120', '240', '360', '720', 'D', 'W', 'M'];
    if (!validIntervals.includes(interval)) {
      throw new BadRequestException(`Invalid interval. Must be one of: ${validIntervals.join(', ')}`);
    }

    // Convert interval to minutes for TimescaleDB query
    const intervalMinutes = this.intervalToMinutes(interval);

    // Try to fetch from TimescaleDB first
    try {
      const { startTime, endTime, limit } = query;

      // Build where clause
      const whereConditions = ['symbol = $1'];
      const params: any[] = [symbol];
      let paramIndex = 2;

      if (startTime) {
        whereConditions.push(`timestamp >= to_timestamp($${paramIndex})`);
        params.push(startTime / 1000); // Convert ms to seconds
        paramIndex++;
      }

      if (endTime) {
        whereConditions.push(`timestamp <= to_timestamp($${paramIndex})`);
        params.push(endTime / 1000);
        paramIndex++;
      }

      const whereClause = whereConditions.join(' AND ');

      // Query TimescaleDB candlestick table
      const candles = await this.prisma.$queryRawUnsafe<any[]>(
        `
        SELECT 
          extract(epoch from timestamp) * 1000 as timestamp,
          open,
          high,
          low,
          close,
          volume
        FROM candlestick
        WHERE ${whereClause}
          AND interval_minutes = $${paramIndex}
        ORDER BY timestamp DESC
        LIMIT $${paramIndex + 1}
        `,
        ...params,
        intervalMinutes,
        limit,
      );

      if (candles.length > 0) {
        this.logger.log(`Found ${candles.length} candles in TimescaleDB`);
        return candles.reverse(); // Return in ascending order
      }

      // If no data in TimescaleDB, fall back to Bybit API
      this.logger.log('No data in TimescaleDB, fetching from Bybit API');
      return await this.fetchFromBybit(symbol, { ...query, interval });
    } catch (error: any) {
      this.logger.error(`Error querying TimescaleDB: ${error.message}`, error.stack);
      // Fall back to Bybit API
      return await this.fetchFromBybit(symbol, { ...query, interval });
    }
  }

  private intervalToMinutes(interval: string): number {
    const map: Record<string, number> = {
      '1': 1,
      '3': 3,
      '5': 5,
      '15': 15,
      '30': 30,
      '60': 60,
      '120': 120,
      '240': 240,
      '360': 360,
      '720': 720,
      'D': 1440,
      'W': 10080,
      'M': 43200,
    };
    return map[interval] || 1;
  }

  private async fetchFromBybit(symbol: string, query: CandlesQueryDto) {
    try {
      const response = await axios.get('https://api.bybit.com/v5/market/kline', {
        params: {
          category: 'linear',
          symbol,
          interval: query.interval,
          start: query.startTime,
          end: query.endTime,
          limit: query.limit,
        },
      });

      if (response.data.retCode !== 0) {
        throw new Error(response.data.retMsg || 'Bybit API error');
      }

      // Transform Bybit response format
      const candles = response.data.result.list.map((item: any) => ({
        timestamp: parseInt(item[0]),
        open: parseFloat(item[1]),
        high: parseFloat(item[2]),
        low: parseFloat(item[3]),
        close: parseFloat(item[4]),
        volume: parseFloat(item[5]),
      }));

      return candles.reverse(); // Bybit returns newest first, reverse to oldest first
    } catch (error: any) {
      this.logger.error(`Error fetching from Bybit: ${error.message}`);
      throw new BadRequestException('Failed to fetch candles data');
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
