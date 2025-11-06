import { BaseEvent } from './order.events';
export interface LiquidationTriggeredEvent extends BaseEvent {
    eventType: 'LIQUIDATION_TRIGGERED';
    data: {
        positionId: string;
        userId: string;
        accountId: string;
        symbol: string;
        quantity: string;
        markPrice: string;
        liquidationPrice: string;
        marginRatio: string;
        triggeredAt: number;
    };
}
export interface MarginCallEvent extends BaseEvent {
    eventType: 'MARGIN_CALL';
    data: {
        userId: string;
        accountId: string;
        currentMarginRatio: string;
        requiredMarginRatio: string;
        deficitAmount: string;
        triggeredAt: number;
    };
}
export interface RiskLimitExceededEvent extends BaseEvent {
    eventType: 'RISK_LIMIT_EXCEEDED';
    data: {
        userId: string;
        accountId: string;
        limitType: 'MAX_POSITIONS' | 'MAX_NOTIONAL' | 'MAX_LEVERAGE';
        currentValue: string;
        limitValue: string;
        triggeredAt: number;
    };
}
export type RiskEvent = LiquidationTriggeredEvent | MarginCallEvent | RiskLimitExceededEvent;
//# sourceMappingURL=risk.events.d.ts.map