// Order book level interface
export interface OrderBookLevel {
  price: string;
  size: string;
  total: string; // Cumulative size
}

// Order book interface
export interface OrderBook {
  symbol: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  timestamp: Date;
  sequence: number;
}

// Public trade interface
export interface Trade {
  id: string;
  symbol: string;
  price: string;
  quantity: string;
  side: 'BUY' | 'SELL';
  timestamp: Date;
}

// Ticker/24h statistics interface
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

// Candlestick/OHLCV data
export interface Candlestick {
  symbol: string;
  interval: string; // '1m', '5m', '15m', '1h', '4h', '1d', etc.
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

// Market data snapshot
export interface MarketSnapshot {
  orderBook: OrderBook;
  ticker: Ticker;
  recentTrades: Trade[];
  timestamp: Date;
}
