import { OrderSide, OrderType, TimeInForce } from '@trading-platform/shared-types';
export interface BaseEvent {
    eventType: string;
    eventId: string;
    timestamp: number;
    version: string;
}
export interface OrderCreatedEvent extends BaseEvent {
    eventType: 'ORDER_CREATED';
    data: {
        orderId: string;
        clientOrderId?: string;
        userId: string;
        accountId: string;
        symbol: string;
        side: OrderSide;
        type: OrderType;
        quantity: string;
        price?: string;
        stopPrice?: string;
        timeInForce: TimeInForce;
        reduceOnly: boolean;
        postOnly: boolean;
    };
}
export interface OrderApprovedEvent extends BaseEvent {
    eventType: 'ORDER_APPROVED';
    data: {
        orderId: string;
        userId: string;
        accountId: string;
        symbol: string;
        approvedAt: number;
    };
}
export interface OrderRejectedEvent extends BaseEvent {
    eventType: 'ORDER_REJECTED';
    data: {
        orderId: string;
        userId: string;
        reason: string;
        code: string;
        rejectedAt: number;
    };
}
export interface OrderAcceptedEvent extends BaseEvent {
    eventType: 'ORDER_ACCEPTED';
    data: {
        orderId: string;
        venueOrderId: string;
        userId: string;
        acceptedAt: number;
    };
}
export interface OrderFilledEvent extends BaseEvent {
    eventType: 'ORDER_FILLED';
    data: {
        orderId: string;
        venueOrderId: string;
        userId: string;
        accountId: string;
        symbol: string;
        side: OrderSide;
        quantity: string;
        price: string;
        fee: string;
        feeCurrency: string;
        venueExecutionId: string;
        filledAt: number;
    };
}
export interface OrderPartiallyFilledEvent extends BaseEvent {
    eventType: 'ORDER_PARTIALLY_FILLED';
    data: {
        orderId: string;
        venueOrderId: string;
        userId: string;
        accountId: string;
        symbol: string;
        side: OrderSide;
        filledQuantity: string;
        remainingQuantity: string;
        price: string;
        fee: string;
        feeCurrency: string;
        venueExecutionId: string;
        filledAt: number;
    };
}
export interface OrderCancelledEvent extends BaseEvent {
    eventType: 'ORDER_CANCELLED';
    data: {
        orderId: string;
        venueOrderId?: string;
        userId: string;
        reason: string;
        cancelledAt: number;
    };
}
export interface OrderCancelRequestedEvent extends BaseEvent {
    eventType: 'ORDER_CANCEL_REQUESTED';
    data: {
        orderId: string;
        userId: string;
        accountId: string;
    };
}
export interface OrderModifyRequestedEvent extends BaseEvent {
    eventType: 'ORDER_MODIFY_REQUESTED';
    data: {
        orderId: string;
        userId: string;
        accountId: string;
        quantity?: string;
        price?: string;
        stopPrice?: string;
    };
}
export interface OrderModifiedEvent extends BaseEvent {
    eventType: 'ORDER_MODIFIED';
    data: {
        orderId: string;
        venueOrderId: string;
        userId: string;
        changes: {
            quantity?: string;
            price?: string;
        };
        modifiedAt: number;
    };
}
export type OrderEvent = OrderCreatedEvent | OrderApprovedEvent | OrderRejectedEvent | OrderAcceptedEvent | OrderFilledEvent | OrderPartiallyFilledEvent | OrderCancelledEvent | OrderCancelRequestedEvent | OrderModifyRequestedEvent | OrderModifiedEvent;
export declare function createOrderEvent<T extends OrderEvent>(eventType: T['eventType'], data: T['data']): T;
export declare function serializeEvent(event: OrderEvent): string;
export declare function deserializeEvent(data: string): OrderEvent;
//# sourceMappingURL=order.events.d.ts.map