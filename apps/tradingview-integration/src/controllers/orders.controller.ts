import { Controller, Post, Get, Patch, Delete, Body, Param, Logger, Inject, HttpException, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { PrismaClient, OrderStatus } from '@prisma/client';
import { OAuth2Guard, RequireScopes } from '../auth/oauth2.guard';

interface CreateOrderDto {
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit' | 'stop' | 'stoplimit';
  qty: number;
  price?: number;
  stopPrice?: number;
  timeInForce?: 'gtc' | 'ioc' | 'fok' | 'day';
  accountId?: string;
}

interface ModifyOrderDto {
  qty?: number;
  price?: number;
  stopPrice?: number;
}

@Controller('orders')
@UseGuards(OAuth2Guard)
export class OrdersController {
  private readonly logger = new Logger(OrdersController.name);
  private prisma: PrismaClient;

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    this.prisma = new PrismaClient();
  }

  @Post()
  @RequireScopes('place_orders')
  async createOrder(@Body() body: CreateOrderDto, @Req() req: any) {
    try {
      const userId = req.user.userId; // Extract from authenticated token
      this.logger.log(`Creating order for user ${userId}: ${JSON.stringify(body)}`);

      // Validate required fields
      if (!body.symbol || !body.side || !body.type || !body.qty) {
        return {
          s: 'error',
          errmsg: 'Missing required fields: symbol, side, type, qty',
          errtype: 'validation',
        };
      }

      // Validate symbol exists and is enabled
      const asset = await this.prisma.asset.findUnique({
        where: { symbol: body.symbol },
      });

      if (!asset || !asset.enabled) {
        return {
          s: 'error',
          errmsg: `Symbol ${body.symbol} not found or disabled`,
          errtype: 'invalid_symbol',
        };
      }

      // Validate price for limit/stoplimit orders
      if ((body.type === 'limit' || body.type === 'stoplimit') && !body.price) {
        return {
          s: 'error',
          errmsg: 'Price required for limit orders',
          errtype: 'validation',
        };
      }

      // Validate stop price for stop/stoplimit orders
      if ((body.type === 'stop' || body.type === 'stoplimit') && !body.stopPrice) {
        return {
          s: 'error',
          errmsg: 'Stop price required for stop orders',
          errtype: 'validation',
        };
      }

      // Generate order ID
      const orderId = `tv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Publish to Kafka 'orders' topic
      const orderCommand = {
        action: 'CREATE',
        orderId,
        userId, // From authenticated session
        accountId: body.accountId || req.user.accountId || 'default',
        assetId: asset.id,
        side: body.side.toUpperCase(),
        type: body.type.toUpperCase(),
        quantity: body.qty.toString(),
        price: body.price?.toString(),
        stopPrice: body.stopPrice?.toString(),
        timeInForce: (body.timeInForce || 'gtc').toUpperCase(),
        source: 'tradingview',
        timestamp: Date.now(),
      };

      this.kafkaClient.emit('orders', orderCommand);

      this.logger.log(`Order published to Kafka: ${orderId}`);

      return {
        s: 'ok',
        d: {
          orderId,
          symbol: body.symbol,
          side: body.side,
          type: body.type,
          qty: body.qty,
          price: body.price,
          status: 'pending',
        },
      };
    } catch (error: any) {
      this.logger.error('Error creating order:', error);
      return {
        s: 'error',
        errmsg: (error as Error).message || 'Failed to create order',
        errtype: 'internal',
      };
    }
  }

  @Get()
  @RequireScopes('read_account')
  async getOrders(@Req() req: any) {
    try {
      const userId = req.user.userId; // From authenticated token

      // Query orders from database
      const orders = await this.prisma.order.findMany({
        where: { userId },
        include: { asset: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      const formattedOrders = orders.map(order => ({
        orderId: order.id,
        symbol: order.asset.symbol,
        side: order.side.toLowerCase(),
        type: order.type.toLowerCase(),
        qty: parseFloat(order.quantity),
        filledQty: parseFloat(order.filledQuantity),
        price: order.price ? parseFloat(order.price) : undefined,
        avgPrice: order.avgFillPrice ? parseFloat(order.avgFillPrice) : undefined,
        status: order.status.toLowerCase(),
        createdAt: order.createdAt.getTime(),
        updatedAt: order.updatedAt.getTime(),
      }));

      return {
        s: 'ok',
        d: formattedOrders,
      };
    } catch (error) {
      this.logger.error('Error fetching orders:', error);
      return {
        s: 'error',
        errmsg: 'Failed to fetch orders',
      };
    }
  }

  @Patch(':id')
  @RequireScopes('modify_orders')
  async modifyOrder(@Param('id') id: string, @Body() body: ModifyOrderDto) {
    try {
      this.logger.log(`Modifying order ${id}: ${JSON.stringify(body)}`);

      // Validate at least one field to modify
      if (!body.qty && !body.price && !body.stopPrice) {
        return {
          s: 'error',
          errmsg: 'At least one field must be provided: qty, price, stopPrice',
          errtype: 'validation',
        };
      }

      // Check if order exists
      const order = await this.prisma.order.findUnique({
        where: { id },
      });

      if (!order) {
        return {
          s: 'error',
          errmsg: `Order ${id} not found`,
          errtype: 'not_found',
        };
      }

      // Check if order is modifiable
      if (![OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED].includes(order.status)) {
        return {
          s: 'error',
          errmsg: `Order ${id} cannot be modified (status: ${order.status})`,
          errtype: 'invalid_status',
        };
      }

      // Publish modify command to Kafka
      const modifyCommand = {
        action: 'MODIFY',
        orderId: id,
        userId: order.userId,
        assetId: order.assetId,
        quantity: body.qty?.toString() || order.quantity,
        price: body.price?.toString() || order.price,
        stopPrice: body.stopPrice?.toString(),
        modifyRequestId: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
      };

      this.kafkaClient.emit('orders', modifyCommand);

      this.logger.log(`Order modify published to Kafka: ${id}`);

      return {
        s: 'ok',
        d: {
          orderId: id,
        },
      };
    } catch (error: any) {
      this.logger.error('Error modifying order:', error);
      return {
        s: 'error',
        errmsg: (error as Error).message || 'Failed to modify order',
        errtype: 'internal',
      };
    }
  }

  @Delete(':id')
  @RequireScopes('cancel_orders')
  async cancelOrder(@Param('id') id: string) {
    try {
      this.logger.log(`Cancelling order ${id}`);

      // Check if order exists
      const order = await this.prisma.order.findUnique({
        where: { id },
      });

      if (!order) {
        return {
          s: 'error',
          errmsg: `Order ${id} not found`,
          errtype: 'not_found',
        };
      }

      // Check if order is cancellable
      if (![OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED].includes(order.status)) {
        return {
          s: 'error',
          errmsg: `Order ${id} cannot be cancelled (status: ${order.status})`,
          errtype: 'invalid_status',
        };
      }

      // Publish cancel command to Kafka
      const cancelCommand = {
        action: 'CANCEL',
        orderId: id,
        userId: order.userId,
        assetId: order.assetId,
        timestamp: Date.now(),
      };

      this.kafkaClient.emit('orders', cancelCommand);

      this.logger.log(`Order cancel published to Kafka: ${id}`);

      return {
        s: 'ok',
        d: {
          orderId: id,
        },
      };
    } catch (error: any) {
      this.logger.error('Error cancelling order:', error);
      return {
        s: 'error',
        errmsg: (error as Error).message || 'Failed to cancel order',
        errtype: 'internal',
      };
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
