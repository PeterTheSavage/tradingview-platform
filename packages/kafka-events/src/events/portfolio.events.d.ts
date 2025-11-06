import { BaseEvent } from './order.events';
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
//# sourceMappingURL=portfolio.events.d.ts.map