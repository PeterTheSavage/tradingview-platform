import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import WebSocket from 'ws';
import Redis from 'ioredis';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@prisma/client';

interface SymbolMapping {
  internalSymbol: string;
  venueSymbol: string;
}

interface Candle {
  symbol: string;
  interval: string;
  openTime: number;
  closeTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  trades: number;
}

@Injectable()
export class BybitIngestorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BybitIngestorService.name);
  private ws!: WebSocket;
  private redis: Redis;
  private prisma: PrismaClient;
  private luaScript: string;
  private scriptSha!: string;
  private symbols: string[] = [];
  private symbolMappings: Map<string, SymbolMapping> = new Map();
  private refreshInterval!: NodeJS.Timeout;
  private pingInterval!: NodeJS.Timeout;
  private candles: Map<string, Candle> = new Map(); // key: symbol:interval
  private candleIntervals = ['1m', '5m', '15m', '1h']; // Supported intervals

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);
    this.prisma = new PrismaClient();
    this.luaScript = readFileSync(
      join(__dirname, '../redis/orderbook-updater.lua'),
      'utf8'
    );
  }

  async onModuleInit() {
    this.logger.log('Market Data Service: BybitIngestorService starting up...');
    this.scriptSha = await this.redis.script('LOAD', this.luaScript) as string;
    this.logger.log(`Loaded Lua script with SHA: ${this.scriptSha}`);
    await this.loadSymbolsFromDatabase();
    this.connect();
    this.refreshInterval = setInterval(async () => {
      this.logger.log('Refreshing symbols from database...');
      await this.loadSymbolsFromDatabase();
    }, 10 * 60 * 1000);
  }

  private connect() {
    const wsUrl = this.configService.get('BYBIT_USE_TESTNET') === 'true'
        ? 'wss://stream-testnet.bybit.com/v5/public/linear'
        : 'wss://stream.bybit.com/v5/public/linear';

    this.ws = new WebSocket(wsUrl);

    this.ws.on('open', () => {
      this.logger.log('Connected to Bybit WebSocket');
      this.subscribeToChannels();
      this.pingInterval = setInterval(() => {
        this.ws.ping();
      }, 20000);
    });

    this.ws.on('message', (data: Buffer) => {
      const message = JSON.parse(data.toString());
      this.handleMessage(message);
    });

    this.ws.on('close', () => {
      this.logger.log('Disconnected from Bybit WebSocket. Reconnecting...');
      clearInterval(this.pingInterval);
      setTimeout(() => this.connect(), 5000);
    });

    this.ws.on('error', (error: Error) => {
      this.logger.error('Bybit WebSocket error:', error);
    });
  }

  private subscribeToChannels() {
    const channels = this.symbols.flatMap(symbol => [
      `orderbook.50.${symbol}`,
      `publicTrade.${symbol}`
    ]);
    this.ws.send(JSON.stringify({ op: 'subscribe', args: channels }));
    this.logger.log(`Subscribed to channels: ${channels.join(', ')}`);
  }

  private async loadSymbolsFromDatabase() {
    try {
      const assets = await this.prisma.asset.findMany({
        where: {
          enabled: true,
          assetClass: 'LINEAR_PERPETUAL',
          quoteCoin: 'USDT',
        },
        select: { symbol: true, venueSymbol: true },
      });

      this.logger.log(`Loaded ${assets.length} enabled assets from database`);

      const newSymbols = assets.map((a: any) => a.venueSymbol);
      const newMappings = new Map<string, SymbolMapping>();
      for (const asset of assets) {
        newMappings.set(asset.venueSymbol, {
          internalSymbol: asset.symbol,
          venueSymbol: asset.venueSymbol,
        });
      }

      const addedSymbols = newSymbols.filter(s => !this.symbols.includes(s));
      // const removedSymbols = this.symbols.filter(s => !newSymbols.includes(s));

      this.symbols = newSymbols;
      this.symbolMappings = newMappings;

      if (this.ws && this.ws.readyState === WebSocket.OPEN && addedSymbols.length > 0) {
        const newChannels = addedSymbols.flatMap(symbol => [
            `orderbook.50.${symbol}`,
            `publicTrade.${symbol}`
        ]);
        this.ws.send(JSON.stringify({ op: 'subscribe', args: newChannels }));
        this.logger.log(`Subscribed to new channels: ${newChannels.join(', ')}`);
      }

      this.logger.log(`Symbol mapping updated: ${this.symbolMappings.size} symbols tracked`);
    } catch (error: any) {
      this.logger.error('Failed to load symbols from database:', error);
    }
  }

  private handleMessage(message: any) {
    if (message.topic) {
        const topicParts = message.topic.split('.');
        const channel = topicParts[0];
        const symbol = topicParts[topicParts.length - 1];

        if (channel === 'orderbook') {
            this.processOrderBook(symbol, message.data, message.ts);
        } else if (channel === 'publicTrade') {
            this.processTrades(symbol, message.data);
        }
    }
  }

  private async processOrderBook(venueSymbol: string, orderbook: any, timestamp: number) {
    const mapping = this.symbolMappings.get(venueSymbol);
    if (!mapping) return;

    const internalSymbol = mapping.internalSymbol;
    const sequence = timestamp;

    await this.updateOrderBookSide(internalSymbol, 'bids', orderbook.b, sequence);
    await this.updateOrderBookSide(internalSymbol, 'asks', orderbook.a, sequence);

    // Compute and store mark price (mid of best bid/ask)
    if (orderbook.b?.length && orderbook.a?.length) {
      const bestBid = parseFloat(orderbook.b[0][0]);
      const bestAsk = parseFloat(orderbook.a[0][0]);
      const markPrice = (bestBid + bestAsk) / 2;
      const markPriceKey = `market:${internalSymbol}:markPrice`;
      // Set with 30s TTL; update frequently
      await this.redis.setex(markPriceKey, 30, markPrice.toString());
      this.logger.debug(`Updated mark price for ${internalSymbol}: ${markPrice}`);
    }

    await this.redis.publish(
      `orderbook:${internalSymbol}`,
      JSON.stringify({
        symbol: internalSymbol,
        bids: orderbook.b.slice(0, 20).map(([price, quantity]) => ({ price, quantity })),
        asks: orderbook.a.slice(0, 20).map(([price, quantity]) => ({ price, quantity })),
        timestamp,
        sequence,
      })
    );
  }

  private async updateOrderBookSide(
    symbol: string,
    side: 'bids' | 'asks',
    levels: string[][],
    sequence: number
  ): Promise<void> {
    const key = `ob:${symbol}:${side}`;
    const formattedLevels = levels.slice(0, 50).map((level: any) => ({ price: level[0], quantity: level[1] }));

    try {
      await this.redis.evalsha(
        this.scriptSha,
        1,
        key,
        JSON.stringify(formattedLevels),
        sequence.toString(),
        'update'
      );
    } catch (error: any) {
      this.logger.error(`Error updating order book side for ${symbol} ${side}:`, error);
    }
  }

  private async processTrades(venueSymbol: string, trades: any[]) {
    const mapping = this.symbolMappings.get(venueSymbol);
    if (!mapping) return;

    const internalSymbol = mapping.internalSymbol;

    for (const trade of trades) {
        const tradeData = {
            symbol: internalSymbol,
            id: trade.i,
            price: parseFloat(trade.p),
            quantity: parseFloat(trade.v),
            side: trade.S.toLowerCase(),
            timestamp: parseInt(trade.T),
        };
      await this.redis.publish(
        `trades:${internalSymbol}`,
        JSON.stringify(tradeData)
      );

      const tradeKey = `trades:${internalSymbol}`;
      await this.redis.lpush(tradeKey, JSON.stringify(tradeData));
      await this.redis.ltrim(tradeKey, 0, 99);
      await this.redis.expire(tradeKey, 300);

      // Aggregate trade into candles for each interval
      await this.aggregateTradeIntoCandles(internalSymbol, tradeData.price, tradeData.quantity, tradeData.timestamp);
    }
  }

  private async aggregateTradeIntoCandles(symbol: string, price: number, quantity: number, timestamp: number) {
    for (const interval of this.candleIntervals) {
      const intervalMs = this.getIntervalMs(interval);
      const openTime = Math.floor(timestamp / intervalMs) * intervalMs;
      const closeTime = openTime + intervalMs - 1;
      const candleKey = `${symbol}:${interval}`;

      let candle = this.candles.get(candleKey);

      if (!candle || candle.openTime !== openTime) {
        // New candle period - publish previous candle if exists
        if (candle) {
          await this.publishCandle(candle);
        }

        // Initialize new candle
        candle = {
          symbol,
          interval,
          openTime,
          closeTime,
          open: price,
          high: price,
          low: price,
          close: price,
          volume: quantity,
          trades: 1,
        };
        this.candles.set(candleKey, candle);
      } else {
        // Update existing candle
        candle.high = Math.max(candle.high, price);
        candle.low = Math.min(candle.low, price);
        candle.close = price;
        candle.volume += quantity;
        candle.trades += 1;
      }

      // Publish candle update to Redis for real-time streaming
      await this.publishCandleUpdate(candle);
    }
  }

  private async publishCandle(candle: Candle) {
    const candleData = {
      symbol: candle.symbol,
      interval: candle.interval,
      openTime: candle.openTime,
      closeTime: candle.closeTime,
      open: candle.open.toString(),
      high: candle.high.toString(),
      low: candle.low.toString(),
      close: candle.close.toString(),
      volume: candle.volume.toString(),
      trades: candle.trades,
    };

    // Store completed candle in Redis
    const redisKey = `candles:${candle.symbol}:${candle.interval}`;
    await this.redis.lpush(redisKey, JSON.stringify(candleData));
    await this.redis.ltrim(redisKey, 0, 999); // Keep last 1000 candles
    await this.redis.expire(redisKey, 86400 * 7); // 7 days TTL

    this.logger.debug(`Completed candle for ${candle.symbol} ${candle.interval}: close=${candle.close}`);
  }

  private async publishCandleUpdate(candle: Candle) {
    const updateData = {
      type: 'candle_update',
      data: {
        symbol: candle.symbol,
        interval: candle.interval,
        openTime: candle.openTime,
        closeTime: candle.closeTime,
        open: candle.open.toString(),
        high: candle.high.toString(),
        low: candle.low.toString(),
        close: candle.close.toString(),
        volume: candle.volume.toString(),
        trades: candle.trades,
      },
    };

    // Publish to Redis for WS Gateway to stream
    await this.redis.publish(
      `candles:${candle.symbol}:${candle.interval}`,
      JSON.stringify(updateData)
    );
  }

  private getIntervalMs(interval: string): number {
    const unit = interval.slice(-1);
    const value = parseInt(interval.slice(0, -1));

    switch (unit) {
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return 60 * 1000; // Default to 1 minute
    }
  }

  async onModuleDestroy() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
    if (this.pingInterval) {
        clearInterval(this.pingInterval);
    }
    if (this.ws) {
      this.ws.close();
    }
    await this.redis.quit();
    await this.prisma.$disconnect();
    this.logger.log('BybitIngestorService shut down');
  }
}