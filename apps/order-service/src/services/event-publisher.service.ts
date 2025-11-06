import { Injectable, Inject, Logger } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class EventPublisher {
  private readonly logger = new Logger(EventPublisher.name);

  constructor(
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    // Connect to Kafka
    await this.kafkaClient.connect();
  }

  async publishOrderCreated(event: {
    orderId: string;
    userId: string;
    symbol: string;
    side: string;
    type: string;
    quantity: string;
    price?: string;
    stopPrice?: string;
    timeInForce: string;
    timestamp: number;
  }) {
    this.logger.log(`Publishing ORDER_CREATED for order ${event.orderId}`);
    return this.kafkaClient.emit('order.created', event);
  }

  async publishOrderCancelled(event: {
    orderId: string;
    userId: string;
    reason?: string;
    timestamp: number;
  }) {
    this.logger.log(`Publishing ORDER_CANCELLED for order ${event.orderId}`);
    return this.kafkaClient.emit('order.cancelled', event);
  }

  async publishOrderModified(event: {
    orderId: string;
    userId: string;
    quantity?: string;
    price?: string;
    timestamp: number;
  }) {
    this.logger.log(`Publishing ORDER_MODIFIED for order ${event.orderId}`);
    return this.kafkaClient.emit('order.modified', event);
  }

  async onModuleDestroy() {
    await this.kafkaClient.close();
  }
}
