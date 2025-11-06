export declare enum OrderSide {
    BUY = "BUY",
    SELL = "SELL"
}
export declare enum OrderType {
    MARKET = "MARKET",
    LIMIT = "LIMIT",
    STOP = "STOP",
    STOP_LIMIT = "STOP_LIMIT"
}
export declare enum OrderStatus {
    NEW = "NEW",
    ACCEPTED = "ACCEPTED",
    PARTIALLY_FILLED = "PARTIALLY_FILLED",
    FILLED = "FILLED",
    CANCELLED = "CANCELLED",
    REJECTED = "REJECTED",
    EXPIRED = "EXPIRED"
}
export declare enum TimeInForce {
    GTC = "GTC",// Good Till Cancel
    IOC = "IOC",// Immediate or Cancel
    FOK = "FOK",// Fill or Kill
    DAY = "DAY"
}
export interface OrderFlags {
    reduceOnly?: boolean;
    postOnly?: boolean;
    hidden?: boolean;
}
export interface Order {
    id: string;
    clientOrderId?: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: OrderSide;
    type: OrderType;
    status: OrderStatus;
    quantity: string;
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
export interface ModifyOrderRequest {
    orderId: string;
    quantity?: string;
    price?: string;
}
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
//# sourceMappingURL=order.types.d.ts.map