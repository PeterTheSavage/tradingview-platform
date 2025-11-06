// Order side enumeration
export enum OrderSide {
  BUY = 'BUY',
  SELL = 'SELL',
}

// Order type enumeration
export enum OrderType {
  MARKET = 'MARKET',
  LIMIT = 'LIMIT',
  STOP = 'STOP',
  STOP_LIMIT = 'STOP_LIMIT',
}

// Order status enumeration
export enum OrderStatus {
  NEW = 'NEW',
  ACCEPTED = 'ACCEPTED',
  PARTIALLY_FILLED = 'PARTIALLY_FILLED',
  FILLED = 'FILLED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
}

// Time in force enumeration
export enum TimeInForce {
  GTC = 'GTC', // Good Till Cancel
  IOC = 'IOC', // Immediate or Cancel
  FOK = 'FOK', // Fill or Kill
  DAY = 'DAY', // Day order
}

// Order flags interface
export interface OrderFlags {
  reduceOnly?: boolean;
  postOnly?: boolean;
  hidden?: boolean;
}

// Main Order interface
export interface Order {
  id: string;
  clientOrderId?: string;
  userId: string;
  accountId: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  status: OrderStatus;
  quantity: string; // Using string for precise decimal representation
  price?: string;
  stopPrice?: string;
  filledQuantity: string;
  avgFillPrice?: string;
  timeInForce: TimeInForce;
  flags: OrderFlags;
  venueOrderId?: string;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;
}

// Order creation request
export interface CreateOrderRequest {
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: string;
  price?: string;
  stopPrice?: string;
  timeInForce?: TimeInForce;
  reduceOnly?: boolean;
  postOnly?: boolean;
  clientOrderId?: string;
}

// Order modification request
export interface ModifyOrderRequest {
  orderId: string;
  quantity?: string;
  price?: string;
}

// Order execution/fill
export interface OrderExecution {
  id: string;
  orderId: string;
  userId: string;
  symbol: string;
  side: OrderSide;
  quantity: string;
  price: string;
  fee: string;
  feeCurrency: string;
  occurredAt: Date;
  venueExecutionId?: string;
}
