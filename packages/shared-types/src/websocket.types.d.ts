export declare enum WSMessageType {
    SUBSCRIBE = "subscribe",
    UNSUBSCRIBE = "unsubscribe",
    PING = "ping",
    AUTH = "auth",
    PONG = "pong",
    SUBSCRIBED = "subscribed",
    UNSUBSCRIBED = "unsubscribed",
    ERROR = "error",
    SNAPSHOT = "snapshot",
    UPDATE = "update"
}
export declare enum WSChannel {
    ORDERBOOK = "orderbook",
    TRADES = "trades",
    TICKER = "ticker",
    USER_ORDERS = "user.orders",
    USER_POSITIONS = "user.positions",
    USER_BALANCES = "user.balances",
    USER_EXECUTIONS = "user.executions"
}
export interface WSMessage {
    type: WSMessageType;
    timestamp: number;
}
export interface WSSubscribeMessage extends WSMessage {
    type: WSMessageType.SUBSCRIBE;
    channel: WSChannel;
    symbol?: string;
}
export interface WSUnsubscribeMessage extends WSMessage {
    type: WSMessageType.UNSUBSCRIBE;
    channel: WSChannel;
    symbol?: string;
}
export interface WSAuthMessage extends WSMessage {
    type: WSMessageType.AUTH;
    token: string;
}
export interface WSUpdateMessage<T = any> extends WSMessage {
    type: WSMessageType.UPDATE;
    channel: WSChannel;
    symbol?: string;
    data: T;
    sequence?: number;
}
export interface WSSnapshotMessage<T = any> extends WSMessage {
    type: WSMessageType.SNAPSHOT;
    channel: WSChannel;
    symbol?: string;
    data: T;
    sequence?: number;
}
export interface WSErrorMessage extends WSMessage {
    type: WSMessageType.ERROR;
    code: string;
    message: string;
}
//# sourceMappingURL=websocket.types.d.ts.map