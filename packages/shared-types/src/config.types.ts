// Symbol/asset class enumeration
export enum AssetClass {
  SPOT = 'SPOT',
  LINEAR_PERPETUAL = 'LINEAR_PERPETUAL', // USDT-margined perpetual
  INVERSE_PERPETUAL = 'INVERSE_PERPETUAL', // Coin-margined perpetual
  FUTURES = 'FUTURES',
  OPTIONS = 'OPTIONS',
}

// Symbol/trading pair interface
export interface Symbol {
  id: string;
  symbol: string; // e.g., 'BTCUSDT'
  baseCoin: string; // e.g., 'BTC'
  quoteCoin: string; // e.g., 'USDT'
  assetClass: AssetClass;
  enabled: boolean;
  minOrderSize: string;
  maxOrderSize: string;
  tickSize: string; // Minimum price increment
  stepSize: string; // Minimum quantity increment
  makerFee: string; // e.g., '0.0002' for 0.02%
  takerFee: string;
  maxLeverage: number;
  maintenanceMarginRate: string;
  fundingInterval?: number; // For perpetuals, in hours
  settlementCurrency?: string;
  contractSize?: string; // For inverse contracts
  venueSymbol?: string; // Symbol on the exchange (Bybit)
  createdAt: Date;
  updatedAt: Date;
}

// Leverage tier interface
export interface LeverageTier {
  id: string;
  symbolId: string;
  symbol: string;
  minNotional: string;
  maxNotional: string;
  maxLeverage: number;
  maintenanceMarginRate: string;
  startingMargin: string; // Initial margin rate
}

// Fee tier interface
export interface FeeTier {
  id: string;
  tier: number;
  minVolume30d: string; // 30-day trading volume requirement
  makerFee: string;
  takerFee: string;
  withdrawalFeeDiscount: string;
}

// AI configuration interface
export interface AIConfig {
  id: string;
  apiUrl: string;
  model: string;
  apiKey: string; // Encrypted
  temperature: number;
  maxTokens: number;
  enabled: boolean;
  rateLimitPerMinute: number;
  updatedAt: Date;
  updatedBy: string;
}

// System configuration
export interface SystemConfig {
  maintenanceMode: boolean;
  tradingEnabled: boolean;
  withdrawalsEnabled: boolean;
  depositsEnabled: boolean;
  maxPositionsPerUser: number;
  maxOrdersPerSecond: number;
  defaultLeverage: number;
  maxLeverage: number;
}
