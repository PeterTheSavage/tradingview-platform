// WebSocket message types
export enum WSMessageType {
  // Client -> Server
  SUBSCRIBE = 'subscribe',
  UNSUBSCRIBE = 'unsubscribe',
  PING = 'ping',
  AUTH = 'auth',

  // Server -> Client
  PONG = 'pong',
  SUBSCRIBED = 'subscribed',
  UNSUBSCRIBED = 'unsubscribed',
  ERROR = 'error',
  SNAPSHOT = 'snapshot',
  UPDATE = 'update',
}

// WebSocket channel types
export enum WSChannel {
  ORDERBOOK = 'orderbook',
  TRADES = 'trades',
  TICKER = 'ticker',
  USER_ORDERS = 'user.orders',
  USER_POSITIONS = 'user.positions',
  USER_BALANCES = 'user.balances',
  USER_EXECUTIONS = 'user.executions',
}

// Base WebSocket message
export interface WSMessage {
  type: WSMessageType;
  timestamp: number;
}

// Subscribe message
export interface WSSubscribeMessage extends WSMessage {
  type: WSMessageType.SUBSCRIBE;
  channel: WSChannel;
  symbol?: string; // Required for market data channels
}

// Unsubscribe message
export interface WSUnsubscribeMessage extends WSMessage {
  type: WSMessageType.UNSUBSCRIBE;
  channel: WSChannel;
  symbol?: string;
}

// Auth message
export interface WSAuthMessage extends WSMessage {
  type: WSMessageType.AUTH;
  token: string;
}

// Update message (server to client)
export interface WSUpdateMessage<T = any> extends WSMessage {
  type: WSMessageType.UPDATE;
  channel: WSChannel;
  symbol?: string;
  data: T;
  sequence?: number;
}

// Snapshot message (server to client)
export interface WSSnapshotMessage<T = any> extends WSMessage {
  type: WSMessageType.SNAPSHOT;
  channel: WSChannel;
  symbol?: string;
  data: T;
  sequence?: number;
}

// Error message
export interface WSErrorMessage extends WSMessage {
  type: WSMessageType.ERROR;
  code: string;
  message: string;
}
