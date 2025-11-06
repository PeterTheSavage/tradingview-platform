// WebSocket message types
export var WSMessageType;
(function (WSMessageType) {
    // Client -> Server
    WSMessageType["SUBSCRIBE"] = "subscribe";
    WSMessageType["UNSUBSCRIBE"] = "unsubscribe";
    WSMessageType["PING"] = "ping";
    WSMessageType["AUTH"] = "auth";
    // Server -> Client
    WSMessageType["PONG"] = "pong";
    WSMessageType["SUBSCRIBED"] = "subscribed";
    WSMessageType["UNSUBSCRIBED"] = "unsubscribed";
    WSMessageType["ERROR"] = "error";
    WSMessageType["SNAPSHOT"] = "snapshot";
    WSMessageType["UPDATE"] = "update";
})(WSMessageType || (WSMessageType = {}));
// WebSocket channel types
export var WSChannel;
(function (WSChannel) {
    WSChannel["ORDERBOOK"] = "orderbook";
    WSChannel["TRADES"] = "trades";
    WSChannel["TICKER"] = "ticker";
    WSChannel["USER_ORDERS"] = "user.orders";
    WSChannel["USER_POSITIONS"] = "user.positions";
    WSChannel["USER_BALANCES"] = "user.balances";
    WSChannel["USER_EXECUTIONS"] = "user.executions";
})(WSChannel || (WSChannel = {}));
//# sourceMappingURL=websocket.types.js.map