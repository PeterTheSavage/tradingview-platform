// Kafka topic names
export const KAFKA_TOPICS = {
  ORDERS: 'orders',
  TRADES: 'trades',
  EXECUTIONS: 'executions',
  MARKET_DATA: 'market-data',
  RISK_EVENTS: 'risk-events',
  NOTIFICATIONS: 'notifications',
  PORTFOLIO_EVENTS: 'portfolio-events',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
