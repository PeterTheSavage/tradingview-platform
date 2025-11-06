import { Injectable, Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { ModifyOrderDto } from './dto/modify-order.dto';
import { OrdersQueryDto } from './dto/orders-query.dto';
import prisma from '@trading-platform/database';
import { ClientKafka } from '@nestjs/microservices';
import { KAFKA_TOPICS, createOrderEvent, OrderCreatedEvent } from '@trading-platform/kafka-events';
import { OrderSide, OrderType, TimeInForce } from '@trading-platform/shared-types';

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrdersService.name);

  constructor(@Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected');
  }

  async onModuleDestroy() {
    await this.kafkaClient.close();
    this.logger.log('Kafka client closed');
  }

  async createOrder(userId: string, createOrderDto: CreateOrderDto) {
    this.logger.log(`Creating order for user ${userId}: ${JSON.stringify(createOrderDto)}`);

    try {
      // Validate symbol exists (lightweight validation only)
      const asset = await prisma.asset.findUnique({
        where: { symbol: createOrderDto.symbol },
      });

      if (!asset) {
        throw new Error(`Symbol ${createOrderDto.symbol} not found`);
      }

      // Get user's account
      const account = await prisma.account.findFirst({
        where: { userId },
      });

      if (!account) {
        throw new Error('No account found for user');
      }

      // Generate order ID
      const orderId = `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // CQRS: Publish command to Kafka only (no DB writes)
      // Order Service will handle persistence after risk checks
      const orderCreatedEvent = createOrderEvent<OrderCreatedEvent>('ORDER_CREATED', {
        orderId,
        userId,
        accountId: account.id,
        symbol: asset.symbol,
        side: createOrderDto.side,
        type: createOrderDto.type,
        quantity: createOrderDto.quantity,
        price: createOrderDto.price,
        stopPrice: createOrderDto.stopPrice,
        timeInForce: createOrderDto.timeInForce || TimeInForce.GTC,
        reduceOnly: createOrderDto.reduceOnly || false,
        postOnly: createOrderDto.postOnly || false,
      });

      this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, orderCreatedEvent);
      this.logger.log(`Emitted ORDER_CREATED command for order ${orderId}`);

      // Return acknowledgment with order ID
      // Client should poll or use WebSocket for status updates
      return {
        id: orderId,
        symbol: asset.symbol,
        side: createOrderDto.side,
        type: createOrderDto.type,
        quantity: createOrderDto.quantity,
        price: createOrderDto.price,
        status: 'PENDING', // Status will be updated by Order Service
        message: 'Order submitted for processing',
      };
    } catch (error) {
      this.logger.error(`Failed to create order: ${(error as Error).message}`);
      throw error;
    }
  }

  async getOrders(userId: string, query: OrdersQueryDto) {
    try {
      const where: any = { userId };
      
      if (query.status?.length) {
        where.status = { in: query.status };
      }
      if (query.symbol) {
        where.asset = { symbol: query.symbol };
      }

      const orders = await prisma.order.findMany({
        where,
        include: { asset: true },
        orderBy: { createdAt: 'desc' },
        take: query.limit || 50,
        skip: query.offset || 0,
      });

      return orders.map(order => ({
        id: order.id,
        symbol: order.asset.symbol,
        side: order.side,
        type: order.type,
        quantity: order.quantity,
        price: order.price,
        stopPrice: order.stopPrice,
        timeInForce: order.timeInForce,
        reduceOnly: order.reduceOnly,
        postOnly: order.postOnly,
        status: order.status,
        filledQuantity: order.filledQuantity,
        avgFillPrice: order.avgFillPrice,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      }));
    } catch (error) {
      this.logger.error(`Failed to get orders: ${(error as Error).message}`);
      throw error;
    }
  }

  async getOrder(userId: string, orderId: string) {
    try {
      const order = await prisma.order.findFirst({
        where: { id: orderId, userId },
        include: { asset: true },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      return {
        id: order.id,
        symbol: order.asset.symbol,
        side: order.side,
        type: order.type,
        quantity: order.quantity,
        price: order.price,
        stopPrice: order.stopPrice,
        timeInForce: order.timeInForce,
        reduceOnly: order.reduceOnly,
        postOnly: order.postOnly,
        status: order.status,
        filledQuantity: order.filledQuantity,
        avgFillPrice: order.avgFillPrice,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      };
    } catch (error) {
      this.logger.error(`Failed to get order ${orderId}: ${(error as Error).message}`);
      throw error;
    }
  }

  async cancelOrder(userId: string, orderId: string) {
    try {
      // Verify order exists and belongs to user
      const order = await prisma.order.findFirst({
        where: { id: orderId, userId },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status === 'FILLED' || order.status === 'CANCELLED') {
        throw new Error(`Cannot cancel order in ${order.status} status`);
      }

      // CQRS: Emit CANCEL command to Kafka (no direct DB update)
      const cancelEvent = createOrderEvent('ORDER_CANCEL_REQUESTED', {
        orderId,
        userId,
        accountId: order.accountId,
      });

      this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, cancelEvent);
      this.logger.log(`Emitted ORDER_CANCEL_REQUESTED command for order ${orderId}`);

      return { 
        id: orderId, 
        status: 'CANCEL_PENDING',
        message: 'Cancel request submitted'
      };
    } catch (error) {
      this.logger.error(`Failed to cancel order ${orderId}: ${(error as Error).message}`);
      throw error;
    }
  }

  async modifyOrder(userId: string, orderId: string, modifyOrderDto: ModifyOrderDto) {
    try {
      const order = await prisma.order.findFirst({
        where: { id: orderId, userId },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status !== 'NEW' && order.status !== 'ACCEPTED') {
        throw new Error(`Cannot modify order in ${order.status} status`);
      }

      // CQRS: Emit MODIFY command to Kafka (no direct DB update)
      const modifyEvent = createOrderEvent('ORDER_MODIFY_REQUESTED', {
        orderId,
        userId,
        accountId: order.accountId,
        quantity: modifyOrderDto.quantity,
        price: modifyOrderDto.price,
        stopPrice: modifyOrderDto.stopPrice,
      });

      this.kafkaClient.emit(KAFKA_TOPICS.ORDERS, modifyEvent);
      this.logger.log(`Emitted ORDER_MODIFY_REQUESTED command for order ${orderId}`);

      return {
        id: orderId,
        status: 'MODIFY_PENDING',
        message: 'Modify request submitted',
        quantity: modifyOrderDto.quantity,
        price: modifyOrderDto.price,
        stopPrice: modifyOrderDto.stopPrice,
      };
    } catch (error) {
      this.logger.error(`Failed to modify order ${orderId}: ${(error as Error).message}`);
      throw error;
    }
  }
}