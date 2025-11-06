export interface OrderBookLevel {
    price: string;
    size: string;
    total: string;
}
export interface OrderBook {
    symbol: string;
    bids: OrderBookLevel[];
    asks: OrderBookLevel[];
    timestamp: Date;
    sequence: number;
}
export interface Trade {
    id: string;
    symbol: string;
    price: string;
    quantity: string;
    side: 'BUY' | 'SELL';
    timestamp: Date;
}
export interface Ticker {
    symbol: string;
    lastPrice: string;
    bidPrice: string;
    askPrice: string;
    highPrice24h: string;
    lowPrice24h: string;
    volume24h: string;
    quoteVolume24h: string;
    priceChange24h: string;
    priceChangePercent24h: string;
    openPrice: string;
    timestamp: Date;
}
export interface Candlestick {
    symbol: string;
    interval: string;
    openTime: Date;
    closeTime: Date;
    open: string;
    high: string;
    low: string;
    close: string;
    volume: string;
    quoteVolume: string;
    trades: number;
}
export interface MarketSnapshot {
    orderBook: OrderBook;
    ticker: Ticker;
    recentTrades: Trade[];
    timestamp: Date;
}
//# sourceMappingURL=market.types.d.ts.map