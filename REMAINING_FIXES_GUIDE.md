# Remaining Critical Fixes - Implementation Guide

## Overview
This document provides detailed implementation guidance for the remaining 6 critical fixes identified in the code review.

---

## Comment 3: Double-Entry Ledger for Trades

### Current State
`apps/portfolio-service/src/handlers/trade-execution.handler.ts` updates balances/positions but doesn't create ledger entries.

### Implementation Steps

1. **Create or fetch ledger accounts** within the transaction:
```typescript
// In processExecution(), within the tx block:

// Get or create ledger accounts for the user/account
const cashAccount = await tx.ledgerAccount.findFirst({
  where: {
    accountId: data.accountId,
    currency: 'USDT', // Settlement currency
    type: 'CASH',
  },
}) || await tx.ledgerAccount.create({
  data: {
    accountId: data.accountId,
    currency: 'USDT',
    type: 'CASH',
    balance: '0',
  },
});

const assetAccount = await tx.ledgerAccount.findFirst({
  where: {
    accountId: data.accountId,
    currency: order.asset.symbol.replace('USDT', ''), // e.g., BTC from BTCUSDT
    type: 'ASSET',
  },
}) || await tx.ledgerAccount.create({
  data: {
    accountId: data.accountId,
    currency: order.asset.symbol.replace('USDT', ''),
    type: 'ASSET',
    balance: '0',
  },
});
```

2. **Create paired ledger entries**:
```typescript
const batchId = `trade-${data.venueExecutionId}`;
const tradeValue = quantity.mul(price);

if (data.side === 'BUY') {
  // DEBIT asset account (increase asset)
  await tx.ledgerEntry.create({
    data: {
      ledgerAccountId: assetAccount.id,
      type: 'DEBIT',
      amount: quantity.toString(),
      batchId,
      description: `Buy ${quantity} ${order.asset.symbol} @ ${price}`,
      reference: data.orderId,
      referenceType: 'TRADE',
    },
  });
  
  // CREDIT cash account (decrease cash)
  await tx.ledgerEntry.create({
    data: {
      ledgerAccountId: cashAccount.id,
      type: 'CREDIT',
      amount: tradeValue.toString(),
      batchId,
      description: `Buy ${quantity} ${order.asset.symbol} @ ${price}`,
      reference: data.orderId,
      referenceType: 'TRADE',
    },
  });
  
  // Fee entry (CREDIT cash)
  if (fee.gt(0)) {
    await tx.ledgerEntry.create({
      data: {
        ledgerAccountId: cashAccount.id,
        type: 'CREDIT',
        amount: fee.toString(),
        batchId,
        description: `Trading fee for ${order.asset.symbol}`,
        reference: data.venueExecutionId,
        referenceType: 'FEE',
      },
    });
  }
} else {
  // SELL: opposite entries
  // CREDIT asset account (decrease asset)
  await tx.ledgerEntry.create({
    data: {
      ledgerAccountId: assetAccount.id,
      type: 'CREDIT',
      amount: quantity.toString(),
      batchId,
      description: `Sell ${quantity} ${order.asset.symbol} @ ${price}`,
      reference: data.orderId,
      referenceType: 'TRADE',
    },
  });
  
  // DEBIT cash account (increase cash)
  await tx.ledgerEntry.create({
    data: {
      ledgerAccountId: cashAccount.id,
      type: 'DEBIT',
      amount: tradeValue.toString(),
      batchId,
      description: `Sell ${quantity} ${order.asset.symbol} @ ${price}`,
      reference: data.orderId,
      referenceType: 'TRADE',
    },
  });
  
  // Fee entry (CREDIT cash)
  if (fee.gt(0)) {
    await tx.ledgerEntry.create({
      data: {
        ledgerAccountId: cashAccount.id,
        type: 'CREDIT',
        amount: fee.toString(),
        batchId,
        description: `Trading fee for ${order.asset.symbol}`,
        reference: data.venueExecutionId,
        referenceType: 'FEE',
      },
    });
  }
}

// Update ledger account balances
await tx.ledgerAccount.update({
  where: { id: assetAccount.id },
  data: {
    balance: data.side === 'BUY' 
      ? new Decimal(assetAccount.balance).add(quantity).toString()
      : new Decimal(assetAccount.balance).sub(quantity).toString(),
  },
});

await tx.ledgerAccount.update({
  where: { id: cashAccount.id },
  data: {
    balance: data.side === 'BUY'
      ? new Decimal(cashAccount.balance).sub(tradeValue).sub(fee).toString()
      : new Decimal(cashAccount.balance).add(tradeValue).sub(fee).toString(),
  },
});
```

3. **Keep existing balance/position updates consistent** with ledger entries

---

## Comment 4: Kafka Connection Lifecycle

### Files to Update
- `apps/api-gateway/src/orders/orders.service.ts`
- `apps/portfolio-service/src/handlers/trade-execution.handler.ts`
- `apps/risk-service/src/handlers/pre-trade-check.handler.ts`
- `apps/venue-adapter-bybit/src/websocket/bybit-execution-stream.service.ts`

### Implementation Pattern

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';

@Injectable()
export class YourService implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka) {}
  
  async onModuleInit() {
    // Connect to Kafka
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected');
    
    // For consumers, subscribe to response topics if using request/response
    // this.kafkaClient.subscribeToResponseOf('topic-name');
  }
  
  async onModuleDestroy() {
    // Gracefully close Kafka connection
    await this.kafkaClient.close();
    this.logger.log('Kafka client closed');
  }
}
```

### Apply to Each Service

1. **API Gateway Orders Service**: Add `OnModuleInit`, `OnModuleDestroy`
2. **Portfolio Handler**: Already has constructor, add lifecycle methods
3. **Risk Handler**: Add lifecycle methods
4. **Bybit Execution Stream**: Already has `onModuleInit`, add `connect()` call

---

## Comment 5: Unify Kafka Topic Constants

### Current State
Mixed use of hard-coded strings and `KAFKA_TOPICS` constants.

### Implementation Steps

1. **Update `packages/kafka-events/src/topics.ts`**:
```typescript
export const KAFKA_TOPICS = {
  ORDERS: 'orders',
  EXECUTIONS: 'executions',
  PORTFOLIO_EVENTS: 'portfolio-events',
  RISK_EVENTS: 'risk-events',
  MARKET_DATA: 'market-data',
} as const;
```

2. **Replace in Risk Service** (`pre-trade-check.handler.ts`):
```typescript
// Before:
this.kafkaClient.emit('orders', event);

// After:
import { KAFKA_TOPICS } from '@trading-platform/kafka-events';
this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, event);
```

3. **Replace in Portfolio Service** (`trade-execution.handler.ts`):
```typescript
// Before:
@MessagePattern('executions')

// After:
import { KAFKA_TOPICS } from '@trading-platform/kafka-events';
@MessagePattern(KAFKA_TOPICS.EXECUTIONS)
```

4. **Replace in Venue Adapter** (`bybit-execution-stream.service.ts`):
```typescript
// Before:
this.kafkaClient.emit('executions', event);

// After:
import { KAFKA_TOPICS } from '@trading-platform/kafka-events';
this.kafkaClient.emit(KAFKA_TOPICS.EXECUTIONS, event);
```

---

## Comment 6: Incremental Orderbook Updates

### File: `apps/user-app/components/orderbook/orderbook.tsx`

### Implementation

```typescript
'use client';

import { useState, useEffect, useRef } from 'react';
import { useWebSocket } from '@/lib/websocket-provider';

interface PriceLevel {
  price: string;
  quantity: string;
  total?: string; // Cumulative
}

interface OrderbookState {
  bids: Map<string, PriceLevel>; // price -> level
  asks: Map<string, PriceLevel>;
  sequence: number;
}

export default function Orderbook({ symbol }: { symbol: string }) {
  const { marketSocket, marketConnected, subscribeMarket, unsubscribeMarket } = useWebSocket();
  const [orderbook, setOrderbook] = useState<OrderbookState>({
    bids: new Map(),
    asks: new Map(),
    sequence: 0,
  });
  const updateThrottle = useRef<NodeJS.Timeout | null>(null);
  const pendingUpdates = useRef<any[]>([]);

  useEffect(() => {
    if (!marketConnected || !marketSocket) return;

    // Subscribe to orderbook
    marketSocket.emit('subscribe', {
      symbol,
      channels: ['orderbook'],
    });

    // Handle snapshot
    const handleSnapshot = (data: any) => {
      const newBids = new Map<string, PriceLevel>();
      const newAsks = new Map<string, PriceLevel>();
      
      data.bids.forEach((level: any) => {
        newBids.set(level.price, level);
      });
      
      data.asks.forEach((level: any) => {
        newAsks.set(level.price, level);
      });
      
      setOrderbook({
        bids: newBids,
        asks: newAsks,
        sequence: data.sequence || 0,
      });
    };

    // Handle delta updates
    const handleUpdate = (data: any) => {
      pendingUpdates.current.push(data);
      
      // Throttle UI updates to 60-100ms
      if (!updateThrottle.current) {
        updateThrottle.current = setTimeout(() => {
          applyPendingUpdates();
          updateThrottle.current = null;
        }, 80);
      }
    };

    subscribeMarket('orderbook_snapshot', handleSnapshot);
    subscribeMarket('orderbook', handleUpdate);

    return () => {
      unsubscribeMarket('orderbook_snapshot', handleSnapshot);
      unsubscribeMarket('orderbook', handleUpdate);
      if (updateThrottle.current) {
        clearTimeout(updateThrottle.current);
      }
    };
  }, [symbol, marketConnected]);

  const applyPendingUpdates = () => {
    if (pendingUpdates.current.length === 0) return;

    setOrderbook(prev => {
      let newBids = new Map(prev.bids);
      let newAsks = new Map(prev.asks);
      let newSequence = prev.sequence;

      // Apply all pending updates
      for (const update of pendingUpdates.current) {
        // Check sequence to prevent out-of-order updates
        if (update.sequence && update.sequence <= newSequence) {
          continue; // Skip old update
        }

        // Apply bid updates
        if (update.bids) {
          update.bids.forEach((level: any) => {
            if (parseFloat(level.quantity) === 0) {
              newBids.delete(level.price);
            } else {
              newBids.set(level.price, level);
            }
          });
        }

        // Apply ask updates
        if (update.asks) {
          update.asks.forEach((level: any) => {
            if (parseFloat(level.quantity) === 0) {
              newAsks.delete(level.price);
            } else {
              newAsks.set(level.price, level);
            }
          });
        }

        newSequence = update.sequence || newSequence;
      }

      pendingUpdates.current = [];

      return {
        bids: newBids,
        asks: newAsks,
        sequence: newSequence,
      };
    });
  };

  // Compute cumulative totals and sort
  const sortedBids = Array.from(orderbook.bids.values())
    .sort((a, b) => parseFloat(b.price) - parseFloat(a.price))
    .slice(0, 20);
    
  const sortedAsks = Array.from(orderbook.asks.values())
    .sort((a, b) => parseFloat(a.price) - parseFloat(b.price))
    .slice(0, 20);

  // Compute cumulative totals
  let bidTotal = 0;
  const bidsWithTotal = sortedBids.map(level => {
    bidTotal += parseFloat(level.quantity);
    return { ...level, total: bidTotal.toFixed(4) };
  });

  let askTotal = 0;
  const asksWithTotal = sortedAsks.map(level => {
    askTotal += parseFloat(level.quantity);
    return { ...level, total: askTotal.toFixed(4) };
  });

  return (
    <div className="h-full flex flex-col">
      {/* Asks (reversed order for display) */}
      <div className="flex-1 overflow-auto">
        {asksWithTotal.reverse().map(level => (
          <div key={level.price} className="flex justify-between text-sm py-1 px-2 hover:bg-gray-700">
            <span className="text-red-400">{parseFloat(level.price).toFixed(2)}</span>
            <span>{parseFloat(level.quantity).toFixed(4)}</span>
            <span className="text-gray-500">{level.total}</span>
          </div>
        ))}
      </div>

      {/* Spread */}
      <div className="py-2 px-2 bg-gray-800 text-center text-sm">
        Spread: {sortedAsks[0] && sortedBids[0] 
          ? (parseFloat(sortedAsks[0].price) - parseFloat(sortedBids[0].price)).toFixed(2)
          : '--'}
      </div>

      {/* Bids */}
      <div className="flex-1 overflow-auto">
        {bidsWithTotal.map(level => (
          <div key={level.price} className="flex justify-between text-sm py-1 px-2 hover:bg-gray-700">
            <span className="text-green-400">{parseFloat(level.price).toFixed(2)}</span>
            <span>{parseFloat(level.quantity).toFixed(4)}</span>
            <span className="text-gray-500">{level.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## Comment 7: Real-Time Candle Streaming

### Server-Side (Market Data Service)

Create `apps/market-data-service/src/aggregators/candle-aggregator.service.ts`:

```typescript
import { Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';

interface Trade {
  price: string;
  quantity: string;
  timestamp: number;
}

interface Candle {
  symbol: string;
  interval: string; // '1m', '5m', '15m', '1h'
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  timestamp: number;
}

@Injectable()
export class CandleAggregatorService {
  private readonly logger = new Logger(CandleAggregatorService.name);
  private redis: Redis;
  private redisPub: Redis;
  private candles: Map<string, Candle> = new Map(); // key: symbol:interval

  constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.redis = new Redis(redisUrl);
    this.redisPub = new Redis(redisUrl);
  }

  async onModuleInit() {
    // Subscribe to trades
    await this.redis.subscribe('trades:*');
    
    this.redis.on('message', (channel, message) => {
      const trade: Trade = JSON.parse(message);
      const symbol = channel.split(':')[1];
      this.processTrade(symbol, trade);
    });

    // Publish candles every second
    setInterval(() => {
      this.publishCandles();
    }, 1000);
  }

  private processTrade(symbol: string, trade: Trade) {
    const intervals = ['1m', '5m', '15m', '1h'];
    const now = Date.now();

    for (const interval of intervals) {
      const key = `${symbol}:${interval}`;
      const intervalMs = this.getIntervalMs(interval);
      const candleStart = Math.floor(now / intervalMs) * intervalMs;

      let candle = this.candles.get(key);

      if (!candle || candle.timestamp !== candleStart) {
        // New candle
        candle = {
          symbol,
          interval,
          open: trade.price,
          high: trade.price,
          low: trade.price,
          close: trade.price,
          volume: trade.quantity,
          timestamp: candleStart,
        };
        this.candles.set(key, candle);
      } else {
        // Update existing candle
        candle.high = Math.max(parseFloat(candle.high), parseFloat(trade.price)).toString();
        candle.low = Math.min(parseFloat(candle.low), parseFloat(trade.price)).toString();
        candle.close = trade.price;
        candle.volume = (parseFloat(candle.volume) + parseFloat(trade.quantity)).toString();
      }
    }
  }

  private publishCandles() {
    for (const [key, candle] of this.candles.entries()) {
      // Publish to Redis
      this.redisPub.publish(
        `candles:${candle.symbol}:${candle.interval}`,
        JSON.stringify(candle)
      );
    }
  }

  private getIntervalMs(interval: string): number {
    const map: Record<string, number> = {
      '1m': 60 * 1000,
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000,
    };
    return map[interval] || 60 * 1000;
  }
}
```

### WebSocket Gateway

Update `apps/ws-gateway/src/market-data/market-data.gateway.ts` to support candle subscriptions:

```typescript
// Add to handleSubscribe method
if (channels.includes('candles')) {
  const interval = payload.interval || '1m';
  redisChannels.push(`candles:${symbol}:${interval}`);
  client.join(`${symbol}:candles:${interval}`);
}

// In setupRedisPubSub, handle candle messages
if (channelType === 'candles') {
  const [_, symbol, interval] = channel.split(':');
  this.server.to(`${symbol}:candles:${interval}`).emit('candle', {
    symbol,
    interval,
    data,
    timestamp: Date.now(),
  });
}
```

### Client-Side

Update `apps/user-app/components/chart/trading-chart.tsx`:

```typescript
useEffect(() => {
  if (!marketConnected || !marketSocket) return;

  // Subscribe to candles
  marketSocket.emit('subscribe', {
    symbol,
    channels: ['candles'],
    interval: '1m',
  });

  const handleCandle = (data: any) => {
    // Debounce updates
    if (updateTimeout.current) {
      clearTimeout(updateTimeout.current);
    }

    updateTimeout.current = setTimeout(() => {
      setChartData(prev => {
        const newData = [...prev];
        const lastCandle = newData[newData.length - 1];

        if (lastCandle && lastCandle.time === data.data.timestamp) {
          // Update existing candle
          newData[newData.length - 1] = {
            time: data.data.timestamp / 1000,
            open: parseFloat(data.data.open),
            high: parseFloat(data.data.high),
            low: parseFloat(data.data.low),
            close: parseFloat(data.data.close),
          };
        } else {
          // New candle
          newData.push({
            time: data.data.timestamp / 1000,
            open: parseFloat(data.data.open),
            high: parseFloat(data.data.high),
            low: parseFloat(data.data.low),
            close: parseFloat(data.data.close),
          });
        }

        return newData;
      });
    }, 250); // 250ms debounce
  };

  subscribeMarket('candle', handleCandle);

  return () => {
    unsubscribeMarket('candle', handleCandle);
    if (updateTimeout.current) {
      clearTimeout(updateTimeout.current);
    }
  };
}, [symbol, marketConnected]);
```

---

## Comment 8: TradingView OAuth Authentication

### File: `apps/tradingview-integration/src/auth/oauth.controller.ts`

```typescript
import { Controller, Get, Post, Query, Body, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import Redis from 'ioredis';
import * as crypto from 'crypto';

@Controller('oauth')
export class OAuthController {
  private redis: Redis;

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  }

  @Get('authorize')
  @UseGuards(JwtAuthGuard) // Require authentication
  async authorize(@Req() req: any, @Query() query: any) {
    const user = req.user; // From JwtAuthGuard
    const { client_id, redirect_uri, scope, state } = query;

    // Validate client_id and redirect_uri
    // ... validation logic ...

    // Generate authorization code
    const code = crypto.randomBytes(32).toString('hex');

    // Store code in Redis with user info
    await this.redis.setex(
      `oauth:code:${code}`,
      600, // 10 minutes
      JSON.stringify({
        userId: user.sub || user.userId,
        clientId: client_id,
        scope,
        redirectUri: redirect_uri,
      })
    );

    // Redirect with code
    const redirectUrl = new URL(redirect_uri);
    redirectUrl.searchParams.set('code', code);
    if (state) redirectUrl.searchParams.set('state', state);

    return { redirect: redirectUrl.toString() };
  }

  @Post('token')
  async token(@Body() body: any) {
    const { code, grant_type, client_id, client_secret } = body;

    if (grant_type !== 'authorization_code') {
      throw new Error('Unsupported grant type');
    }

    // Retrieve code data from Redis
    const codeData = await this.redis.get(`oauth:code:${code}`);
    if (!codeData) {
      throw new Error('Invalid or expired code');
    }

    const data = JSON.parse(codeData);

    // Validate client
    if (data.clientId !== client_id) {
      throw new Error('Client mismatch');
    }

    // Generate access token
    const accessToken = crypto.randomBytes(32).toString('hex');
    const refreshToken = crypto.randomBytes(32).toString('hex');

    // Store tokens in Redis
    await this.redis.setex(
      `oauth:access:${accessToken}`,
      3600, // 1 hour
      JSON.stringify({
        userId: data.userId,
        scope: data.scope,
        clientId: client_id,
      })
    );

    await this.redis.setex(
      `oauth:refresh:${refreshToken}`,
      86400 * 30, // 30 days
      JSON.stringify({
        userId: data.userId,
        scope: data.scope,
        clientId: client_id,
      })
    );

    // Delete used code
    await this.redis.del(`oauth:code:${code}`);

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: refreshToken,
      scope: data.scope,
    };
  }
}
```

### OAuth2 Guard with Scope Validation

File: `apps/tradingview-integration/src/auth/oauth2.guard.ts`

```typescript
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import Redis from 'ioredis';

@Injectable()
export class OAuth2Guard implements CanActivate {
  private redis: Redis;

  constructor(private reflector: Reflector) {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return false;
    }

    const token = authHeader.substring(7);

    // Validate token
    const tokenData = await this.redis.get(`oauth:access:${token}`);
    if (!tokenData) {
      return false;
    }

    const data = JSON.parse(tokenData);

    // Check required scopes
    const requiredScopes = this.reflector.get<string[]>('scopes', context.getHandler());
    if (requiredScopes) {
      const userScopes = data.scope.split(' ');
      const hasAllScopes = requiredScopes.every(scope => userScopes.includes(scope));
      if (!hasAllScopes) {
        return false;
      }
    }

    // Attach user to request
    request.user = { userId: data.userId, scopes: data.scope.split(' ') };

    return true;
  }
}
```

### Apply to Controllers

```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { OAuth2Guard } from '../auth/oauth2.guard';
import { Scopes } from '../auth/scopes.decorator';

@Controller('api/v1/orders')
@UseGuards(OAuth2Guard)
export class OrdersController {
  @Get()
  @Scopes('read_orders')
  async getOrders(@Req() req: any) {
    const userId = req.user.userId;
    // ... implementation
  }

  @Post()
  @Scopes('place_orders')
  async placeOrder(@Req() req: any, @Body() body: any) {
    const userId = req.user.userId;
    // ... implementation
  }
}
```

---

## Testing Checklist

After implementing all fixes:

- [ ] Encryption key generated and set in environment
- [ ] API keys encrypted in database
- [ ] Ledger entries created for all trades
- [ ] Kafka clients connect on module init
- [ ] All Kafka topics use constants
- [ ] Orderbook updates incrementally
- [ ] Candles stream in real-time
- [ ] TradingView OAuth uses real users
- [ ] All services start without errors
- [ ] End-to-end order flow works

---

**Generated:** 2025-11-05
**Status:** Implementation guide for 6 remaining fixes
