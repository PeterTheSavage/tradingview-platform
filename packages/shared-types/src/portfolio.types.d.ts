import { OrderSide } from './order.types';
export declare enum PositionSide {
    LONG = "LONG",
    SHORT = "SHORT"
}
export interface Position {
    id: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: PositionSide;
    quantity: string;
    entryPrice: string;
    markPrice: string;
    liquidationPrice?: string;
    unrealizedPnL: string;
    realizedPnL: string;
    margin: string;
    leverage: number;
    maintenanceMargin: string;
    marginRatio: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface Balance {
    userId: string;
    accountId: string;
    currency: string;
    available: string;
    locked: string;
    total: string;
    updatedAt: Date;
}
export declare enum LedgerSide {
    DEBIT = "DEBIT",
    CREDIT = "CREDIT"
}
export declare enum LedgerRefType {
    DEPOSIT = "DEPOSIT",
    WITHDRAWAL = "WITHDRAWAL",
    TRADE = "TRADE",
    FEE = "FEE",
    FUNDING = "FUNDING",
    LIQUIDATION = "LIQUIDATION",
    TRANSFER = "TRANSFER",
    ADJUSTMENT = "ADJUSTMENT"
}
export interface LedgerEntry {
    id: string;
    batchId: string;
    accountId: string;
    currency: string;
    side: LedgerSide;
    amount: string;
    refType: LedgerRefType;
    refId: string;
    description?: string;
    postedAt: Date;
}
export interface Account {
    id: string;
    userId: string;
    type: 'SPOT' | 'MARGIN' | 'FUTURES';
    currency: string;
    status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
    createdAt: Date;
    updatedAt: Date;
}
export interface PortfolioSummary {
    userId: string;
    accountId: string;
    totalEquity: string;
    availableBalance: string;
    marginUsed: string;
    marginLevel: string;
    unrealizedPnL: string;
    realizedPnL: string;
    totalPnL: string;
    positions: Position[];
    balances: Balance[];
    updatedAt: Date;
}
export interface TradeRecord {
    id: string;
    orderId: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: OrderSide;
    quantity: string;
    price: string;
    fee: string;
    feeCurrency: string;
    realizedPnL?: string;
    occurredAt: Date;
}
//# sourceMappingURL=portfolio.types.d.ts.map