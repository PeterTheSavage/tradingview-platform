import { BaseEvent } from './order.events';
export interface MarketDataTickEvent extends BaseEvent {
    eventType: 'MARKET_DATA_TICK';
    data: {
        symbol: string;
        price: string;
        quantity: string;
        side: 'BUY' | 'SELL';
        timestamp: number;
        sequence: number;
    };
}
export interface OrderbookUpdateEvent extends BaseEvent {
    eventType: 'ORDERBOOK_UPDATE';
    data: {
        symbol: string;
        bids: Array<{
            price: string;
            size: string;
        }>;
        asks: Array<{
            price: string;
            size: string;
        }>;
        timestamp: number;
        sequence: number;
    };
}
export interface TickerUpdateEvent extends BaseEvent {
    eventType: 'TICKER_UPDATE';
    data: {
        symbol: string;
        lastPrice: string;
        bidPrice: string;
        askPrice: string;
        highPrice24h: string;
        lowPrice24h: string;
        volume24h: string;
        priceChange24h: string;
        timestamp: number;
    };
}
export type MarketDataEvent = MarketDataTickEvent | OrderbookUpdateEvent | TickerUpdateEvent;
//# sourceMappingURL=market-data.events.d.ts.map