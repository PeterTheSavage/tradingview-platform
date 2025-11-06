import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ModifyOrderDto } from './dto/modify-order.dto';
import { OrdersQueryDto } from './dto/orders-query.dto';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid request' })
  async createOrder(
    @CurrentUser('userId') userId: string,
    @Body() createOrderDto: CreateOrderDto
  ) {
    return this.ordersService.createOrder(userId, createOrderDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get user orders' })
  @ApiResponse({ status: 200, description: 'Orders retrieved successfully' })
  async getOrders(
    @CurrentUser('userId') userId: string,
    @Query() query: OrdersQueryDto
  ) {
    return this.ordersService.getOrders(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID' })
  @ApiResponse({ status: 200, description: 'Order retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrder(
    @CurrentUser('userId') userId: string,
    @Param('id') orderId: string
  ) {
    return this.ordersService.getOrder(userId, orderId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an order' })
  @ApiResponse({ status: 200, description: 'Order cancelled successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async cancelOrder(
    @CurrentUser('userId') userId: string,
    @Param('id') orderId: string
  ) {
    return this.ordersService.cancelOrder(userId, orderId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modify an order' })
  @ApiResponse({ status: 200, description: 'Order modified successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async modifyOrder(
    @CurrentUser('userId') userId: string,
    @Param('id') orderId: string,
    @Body() modifyOrderDto: ModifyOrderDto
  ) {
    return this.ordersService.modifyOrder(userId, orderId, modifyOrderDto);
  }
}
