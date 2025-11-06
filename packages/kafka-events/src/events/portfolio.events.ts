import { BaseEvent } from './order.events';

// Position Updated Event
export interface PositionUpdatedEvent extends BaseEvent {
  eventType: 'POSITION_UPDATED';
  data: {
    positionId: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: 'LONG' | 'SHORT';
    quantity: string;
    entryPrice: string;
    markPrice: string;
    liquidationPrice?: string;
    unrealizedPnL: string;
    realizedPnL: string;
    margin: string;
    leverage: number;
    updatedAt: number;
  };
}

// Balance Updated Event
export interface BalanceUpdatedEvent extends BaseEvent {
  eventType: 'BALANCE_UPDATED';
  data: {
    userId: string;
    accountId: string;
    currency: string;
    available: string;
    locked: string;
    total: string;
    updatedAt: number;
  };
}

// Trade Recorded Event
export interface TradeRecordedEvent extends BaseEvent {
  eventType: 'TRADE_RECORDED';
  data: {
    tradeId: string;
    orderId: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    quantity: string;
    price: string;
    fee: string;
    feeCurrency: string;
    realizedPnL?: string;
    occurredAt: number;
  };
}

export type PortfolioEvent = PositionUpdatedEvent | BalanceUpdatedEvent | TradeRecordedEvent;
