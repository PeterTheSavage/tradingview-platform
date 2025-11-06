import { OrderSide, OrderType, TimeInForce } from '@trading-platform/shared-types';

// Base event interface
export interface BaseEvent {
  eventType: string;
  eventId: string;
  timestamp: number;
  version: string;
}

// Order Created Event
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

// Order Approved Event (after risk checks)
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

// Order Rejected Event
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

// Order Accepted Event (accepted by venue)
export interface OrderAcceptedEvent extends BaseEvent {
  eventType: 'ORDER_ACCEPTED';
  data: {
    orderId: string;
    venueOrderId: string;
    userId: string;
    acceptedAt: number;
  };
}

// Order Filled Event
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

// Order Partially Filled Event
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

// Order Cancelled Event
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

// Order Cancel Requested Event
export interface OrderCancelRequestedEvent extends BaseEvent {
  eventType: 'ORDER_CANCEL_REQUESTED';
  data: {
    orderId: string;
    userId: string;
    accountId: string;
  };
}

// Order Modify Requested Event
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

// Order Modified Event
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

// Union type of all order events
export type OrderEvent =
  | OrderCreatedEvent
  | OrderApprovedEvent
  | OrderRejectedEvent
  | OrderAcceptedEvent
  | OrderFilledEvent
  | OrderPartiallyFilledEvent
  | OrderCancelledEvent
  | OrderCancelRequestedEvent
  | OrderModifyRequestedEvent
  | OrderModifiedEvent;

// Helper function to create event
export function createOrderEvent<T extends OrderEvent>(
  eventType: T['eventType'],
  data: T['data']
): T {
  return {
    eventType,
    eventId: generateEventId(),
    timestamp: Date.now(),
    version: '1.0.0',
    data,
  } as T;
}

// Helper to generate event ID
function generateEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Serialization helpers
export function serializeEvent(event: OrderEvent): string {
  return JSON.stringify(event);
}

export function deserializeEvent(data: string): OrderEvent {
  return JSON.parse(data) as OrderEvent;
}
