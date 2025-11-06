export declare const KAFKA_TOPICS: {
    readonly ORDERS: "orders";
    readonly TRADES: "trades";
    readonly EXECUTIONS: "executions";
    readonly MARKET_DATA: "market-data";
    readonly RISK_EVENTS: "risk-events";
    readonly NOTIFICATIONS: "notifications";
    readonly PORTFOLIO_EVENTS: "portfolio-events";
};
export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
//# sourceMappingURL=topics.d.ts.map