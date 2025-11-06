import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Decimal } from 'decimal.js';

interface Trade {
  symbol: string;
  price: string;
  quantity: string;
  timestamp: number;
  side: 'BUY' | 'SELL';
}

interface Candle {
  symbol: string;
  interval: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  openTime: number;
  closeTime: number;
  trades: number;
}

interface CandleState {
  open: Decimal;
  high: Decimal;
  low: Decimal;
  close: Decimal;
  volume: Decimal;
  openTime: number;
  closeTime: number;
  trades: number;
}

@Injectable()
export class CandleAggregatorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CandleAggregatorService.name);
  private redis: Redis;
  private redisSub: Redis;
  
  // Active candles: Map<"symbol:interval", CandleState>
  private activeCandles = new Map<string, CandleState>();
  
  // Supported intervals in milliseconds
  private readonly intervals = {
    '1m': 60 * 1000,
    '5m': 5 * 60 * 1000,
    '15m': 15 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '4h': 4 * 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000,
  };

  constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.redis = new Redis(redisUrl);
    this.redisSub = new Redis(redisUrl);

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });

    this.redisSub.on('error', (err) => {
      this.logger.error('Redis subscriber connection error:', err);
    });
  }

  async onModuleInit() {
    this.logger.log('Starting candle aggregator service');

    // Subscribe to trade events
    await this.redisSub.subscribe('trades');

    this.redisSub.on('message', (channel, message) => {
      if (channel === 'trades') {
        try {
          const trade: Trade = JSON.parse(message);
          this.processTrade(trade);
        } catch (error: any) {
          this.logger.error(`Error processing trade: ${error.message}`);
        }
      }
    });

    // Start interval timers for candle finalization
    this.startCandleTimers();

    this.logger.log('Candle aggregator service started');
  }

  async onModuleDestroy() {
    await this.redisSub.quit();
    await this.redis.quit();
    this.logger.log('Candle aggregator service stopped');
  }

  private processTrade(trade: Trade) {
    const price = new Decimal(trade.price);
    const quantity = new Decimal(trade.quantity);
    const timestamp = trade.timestamp;

    // Update candles for all intervals
    for (const [interval, duration] of Object.entries(this.intervals)) {
      const key = `${trade.symbol}:${interval}`;
      const openTime = this.getCandleOpenTime(timestamp, duration);
      const closeTime = openTime + duration;

      let candle = this.activeCandles.get(key);

      if (!candle || candle.openTime !== openTime) {
        // Finalize previous candle if exists
        if (candle) {
          this.finalizeCandle(trade.symbol, interval, candle);
        }

        // Start new candle
        candle = {
          open: price,
          high: price,
          low: price,
          close: price,
          volume: quantity,
          openTime,
          closeTime,
          trades: 1,
        };

        this.activeCandles.set(key, candle);
        this.logger.debug(`Started new ${interval} candle for ${trade.symbol} at ${openTime}`);
      } else {
        // Update existing candle
        candle.high = Decimal.max(candle.high, price);
        candle.low = Decimal.min(candle.low, price);
        candle.close = price;
        candle.volume = candle.volume.add(quantity);
        candle.trades += 1;
      }

      // Publish real-time update
      this.publishCandleUpdate(trade.symbol, interval, candle);
    }
  }

  private getCandleOpenTime(timestamp: number, interval: number): number {
    return Math.floor(timestamp / interval) * interval;
  }

  private async publishCandleUpdate(symbol: string, interval: string, candle: CandleState) {
    const candleData: Candle = {
      symbol,
      interval,
      open: candle.open.toFixed(8),
      high: candle.high.toFixed(8),
      low: candle.low.toFixed(8),
      close: candle.close.toFixed(8),
      volume: candle.volume.toFixed(8),
      openTime: candle.openTime,
      closeTime: candle.closeTime,
      trades: candle.trades,
    };

    // Publish to Redis for WebSocket distribution
    await this.redis.publish(
      `candles:${symbol}:${interval}`,
      JSON.stringify({
        type: 'candle_update',
        data: candleData,
        timestamp: Date.now(),
      })
    );

    // Also store in Redis for historical queries
    await this.redis.zadd(
      `candles:${symbol}:${interval}:history`,
      candle.openTime,
      JSON.stringify(candleData)
    );

    // Keep only last 1000 candles
    await this.redis.zremrangebyrank(
      `candles:${symbol}:${interval}:history`,
      0,
      -1001
    );
  }

  private async finalizeCandle(symbol: string, interval: string, candle: CandleState) {
    this.logger.debug(
      `Finalized ${interval} candle for ${symbol}: ` +
      `O=${candle.open} H=${candle.high} L=${candle.low} C=${candle.close} V=${candle.volume}`
    );

    // Publish final candle
    await this.publishCandleUpdate(symbol, interval, candle);

    // Emit finalization event
    await this.redis.publish(
      `candles:${symbol}:${interval}`,
      JSON.stringify({
        type: 'candle_closed',
        data: {
          symbol,
          interval,
          openTime: candle.openTime,
          closeTime: candle.closeTime,
        },
        timestamp: Date.now(),
      })
    );
  }

  private startCandleTimers() {
    // Check every second for candles that need to be finalized
    setInterval(() => {
      const now = Date.now();

      for (const [key, candle] of this.activeCandles.entries()) {
        if (now >= candle.closeTime) {
          const [symbol, interval] = key.split(':');
          this.finalizeCandle(symbol, interval, candle);
          this.activeCandles.delete(key);
        }
      }
    }, 1000);

    this.logger.log('Candle finalization timer started');
  }

  /**
   * Get historical candles from Redis
   */
  async getHistoricalCandles(
    symbol: string,
    interval: string,
    limit: number = 100
  ): Promise<Candle[]> {
    const key = `candles:${symbol}:${interval}:history`;
    const candleStrings = await this.redis.zrevrange(key, 0, limit - 1);

    return candleStrings.map(str => JSON.parse(str));
  }

  /**
   * Get current active candle
   */
  getCurrentCandle(symbol: string, interval: string): Candle | null {
    const key = `${symbol}:${interval}`;
    const candle = this.activeCandles.get(key);

    if (!candle) return null;

    return {
      symbol,
      interval,
      open: candle.open.toFixed(8),
      high: candle.high.toFixed(8),
      low: candle.low.toFixed(8),
      close: candle.close.toFixed(8),
      volume: candle.volume.toFixed(8),
      openTime: candle.openTime,
      closeTime: candle.closeTime,
      trades: candle.trades,
    };
  }
}
