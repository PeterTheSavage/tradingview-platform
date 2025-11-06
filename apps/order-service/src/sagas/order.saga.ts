import { Injectable, Logger } from '@nestjs/common';
import { ICommand, ofType, Saga } from '@nestjs/cqrs';
import { Observable } from 'rxjs';
import { delay, map } from 'rxjs/operators';

@Injectable()
export class OrderSaga {
  private readonly logger = new Logger(OrderSaga.name);

  @Saga()
  orderCreated = (events$: Observable<any>): Observable<ICommand> => {
    return events$.pipe(
      ofType('order.created'),
      delay(100), // Small delay to ensure order is persisted
      map(event => {
        this.logger.log(`OrderSaga: Received ORDER_CREATED for order ${event.orderId}`);
        
        // TODO: Emit risk check request to risk-service
        // For now, we'll emit a placeholder command to route directly to venue
        // In production, this would wait for risk approval before routing
        
        return {
          type: 'ROUTE_ORDER_TO_VENUE',
          orderId: event.orderId,
          userId: event.userId,
          symbol: event.symbol,
          side: event.side,
          orderType: event.type,
          quantity: event.quantity,
          price: event.price,
          stopPrice: event.stopPrice,
          timeInForce: event.timeInForce,
        };
      }),
    );
  };

  // Future: React to ORDER_APPROVED/ORDER_REJECTED from risk service
  // @Saga()
  // orderApproved = (events$: Observable<any>): Observable<ICommand> => {
  //   return events$.pipe(
  //     ofType('order.approved'),
  //     map(event => ({
  //       type: 'ROUTE_ORDER_TO_VENUE',
  //       ...event,
  //     })),
  //   );
  // };

  // @Saga()
  // orderRejected = (events$: Observable<any>): Observable<ICommand> => {
  //   return events$.pipe(
  //     ofType('order.rejected'),
  //     map(event => ({
  //       type: 'UPDATE_ORDER_STATUS',
  //       orderId: event.orderId,
  //       status: 'REJECTED',
  //       reason: event.reason,
  //     })),
  //   );
  // };
}
