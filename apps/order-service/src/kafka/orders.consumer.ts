import { Injectable, Logger, OnModuleInit, Inject } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { CommandBus } from '@nestjs/cqrs';
import { CreateOrderCommand } from '../commands/create-order.command';
import { CancelOrderCommand } from '../commands/cancel-order.command';
import { ModifyOrderCommand } from '../commands/modify-order.command';
import { OrderEvent, OrderCreatedEvent, OrderCancelRequestedEvent, OrderModifyRequestedEvent, OrderApprovedEvent, OrderRejectedEvent } from '@trading-platform/kafka-events';
import prisma from '@trading-platform/database';

@Injectable()
export class OrdersConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrdersConsumer.name);

  constructor(
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka,
    private readonly commandBus: CommandBus,
  ) {}

  async onModuleInit() {
    this.logger.log('OrdersConsumer: Initializing Kafka consumer...');
    
    // Subscribe to orders topic
    this.kafkaClient.subscribeToResponseOf('orders');
    await this.kafkaClient.connect();
    
    this.logger.log('OrdersConsumer: Connected to Kafka, subscribing to orders topic');

    // Listen to orders topic and dispatch commands
    this.kafkaClient
      .subscribe('orders')
      .subscribe({
        next: async (message: any) => {
          try {
            const event = message.value as OrderEvent;
            this.logger.log(`Received event from orders topic: ${event.eventType}`);

            switch (event.eventType) {
              case 'ORDER_CREATED':
                await this.handleOrderCreated(event as OrderCreatedEvent);
                break;
              case 'ORDER_CANCEL_REQUESTED':
                await this.handleCancelRequested(event as OrderCancelRequestedEvent);
                break;
              case 'ORDER_MODIFY_REQUESTED':
                await this.handleModifyRequested(event as OrderModifyRequestedEvent);
                break;
              case 'ORDER_APPROVED':
                await this.handleOrderApproved(event as OrderApprovedEvent);
                break;
              case 'ORDER_REJECTED':
                await this.handleOrderRejected(event as OrderRejectedEvent);
                break;
              default:
                this.logger.debug(`Ignoring event type: ${event.eventType}`);
            }
          } catch (error) {
            this.logger.error(`Failed to process message: ${(error as Error).message}`);
          }
        },
        error: (error: Error) => {
          this.logger.error(`Kafka subscription error: ${(error as Error).message}`);
        },
      });
  }

  private async handleOrderCreated(event: OrderCreatedEvent) {
    const { orderId, userId, symbol, accountId, side, type, quantity, price, stopPrice, timeInForce, clientOrderId } = event.data;

    const command = new CreateOrderCommand(
      userId,
      symbol,
      side,
      type,
      quantity,
      price,
      stopPrice,
      timeInForce,
      clientOrderId || orderId,
    );

    await this.commandBus.execute(command);
    this.logger.log(`CreateOrderCommand executed for order ${orderId}`);
  }

  private async handleCancelRequested(event: OrderCancelRequestedEvent) {
    const { orderId, userId } = event.data;

    const command = new CancelOrderCommand(userId, orderId);

    await this.commandBus.execute(command);
    this.logger.log(`CancelOrderCommand executed for order ${orderId}`);
  }

  private async handleModifyRequested(event: OrderModifyRequestedEvent) {
    const { orderId, userId, quantity, price } = event.data;

    const command = new ModifyOrderCommand(
      userId,
      orderId,
      quantity,
      price,
    );

    await this.commandBus.execute(command);
    this.logger.log(`ModifyOrderCommand executed for order ${orderId}`);
  }

  private async handleOrderApproved(event: OrderApprovedEvent) {
    const { orderId } = event.data;
    
    // Update order status to ACCEPTED
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'ACCEPTED' },
    });

    this.logger.log(`Order ${orderId} status updated to ACCEPTED`);
  }

  private async handleOrderRejected(event: OrderRejectedEvent) {
    const { orderId, reason } = event.data;
    
    // Update order status to REJECTED
    await prisma.order.update({
      where: { id: orderId },
      data: { 
        status: 'REJECTED',
        rejectionReason: reason,
      },
    });

    this.logger.log(`Order ${orderId} status updated to REJECTED: ${reason}`);
  }
}
