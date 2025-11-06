export declare enum AssetClass {
    SPOT = "SPOT",
    LINEAR_PERPETUAL = "LINEAR_PERPETUAL",// USDT-margined perpetual
    INVERSE_PERPETUAL = "INVERSE_PERPETUAL",// Coin-margined perpetual
    FUTURES = "FUTURES",
    OPTIONS = "OPTIONS"
}
export interface Symbol {
    id: string;
    symbol: string;
    baseCoin: string;
    quoteCoin: string;
    assetClass: AssetClass;
    enabled: boolean;
    minOrderSize: string;
    maxOrderSize: string;
    tickSize: string;
    stepSize: string;
    makerFee: string;
    takerFee: string;
    maxLeverage: number;
    maintenanceMarginRate: string;
    fundingInterval?: number;
    settlementCurrency?: string;
    contractSize?: string;
    venueSymbol?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface LeverageTier {
    id: string;
    symbolId: string;
    symbol: string;
    minNotional: string;
    maxNotional: string;
    maxLeverage: number;
    maintenanceMarginRate: string;
    startingMargin: string;
}
export interface FeeTier {
    id: string;
    tier: number;
    minVolume30d: string;
    makerFee: string;
    takerFee: string;
    withdrawalFeeDiscount: string;
}
export interface AIConfig {
    id: string;
    apiUrl: string;
    model: string;
    apiKey: string;
    temperature: number;
    maxTokens: number;
    enabled: boolean;
    rateLimitPerMinute: number;
    updatedAt: Date;
    updatedBy: string;
}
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
//# sourceMappingURL=config.types.d.ts.map