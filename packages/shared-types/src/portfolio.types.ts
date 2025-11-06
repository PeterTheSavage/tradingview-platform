import { OrderSide } from './order.types';

// Position side enumeration
export enum PositionSide {
  LONG = 'LONG',
  SHORT = 'SHORT',
}

// Position interface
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
  marginRatio: string; // Current margin / maintenance margin
  createdAt: Date;
  updatedAt: Date;
}

// Balance interface
export interface Balance {
  userId: string;
  accountId: string;
  currency: string;
  available: string;
  locked: string;
  total: string;
  updatedAt: Date;
}

// Ledger entry side
export enum LedgerSide {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

// Ledger reference type
export enum LedgerRefType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  TRADE = 'TRADE',
  FEE = 'FEE',
  FUNDING = 'FUNDING',
  LIQUIDATION = 'LIQUIDATION',
  TRANSFER = 'TRANSFER',
  ADJUSTMENT = 'ADJUSTMENT',
}

// Ledger entry interface (double-entry accounting)
export interface LedgerEntry {
  id: string;
  batchId: string; // Links debit and credit entries
  accountId: string;
  currency: string;
  side: LedgerSide;
  amount: string;
  refType: LedgerRefType;
  refId: string;
  description?: string;
  postedAt: Date;
}

// Account interface
export interface Account {
  id: string;
  userId: string;
  type: 'SPOT' | 'MARGIN' | 'FUTURES';
  currency: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  createdAt: Date;
  updatedAt: Date;
}

// Portfolio summary
export interface PortfolioSummary {
  userId: string;
  accountId: string;
  totalEquity: string;
  availableBalance: string;
  marginUsed: string;
  marginLevel: string; // Equity / Margin Used
  unrealizedPnL: string;
  realizedPnL: string;
  totalPnL: string;
  positions: Position[];
  balances: Balance[];
  updatedAt: Date;
}

// Trade record (user's filled order)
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
