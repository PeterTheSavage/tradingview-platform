import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { CreateOrderCommand } from '../create-order.command';
import { PrismaService } from '../../services/prisma.service';
import { EventPublisher } from '../../services/event-publisher.service';
import { randomUUID } from 'crypto';

@CommandHandler(CreateOrderCommand)
export class CreateOrderCommandHandler implements ICommandHandler<CreateOrderCommand> {
  private readonly logger = new Logger(CreateOrderCommandHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventPublisher: EventPublisher,
  ) {}

  async execute(command: CreateOrderCommand): Promise<{ orderId: string }> {
    this.logger.log(`Creating order for user ${command.userId}, symbol ${command.symbol}`);

    // Generate order ID
    const orderId = command.clientOrderId || randomUUID();

    try {
      // Validate symbol exists and is enabled, get assetId
      const asset = await this.prisma.asset.findFirst({
        where: {
          symbol: command.symbol,
          enabled: true,
        },
      });

      if (!asset) {
        throw new Error(`Symbol ${command.symbol} not found or not enabled`);
      }

      // Get user's account to retrieve accountId
      const account = await this.prisma.account.findFirst({
        where: { userId: command.userId },
      });

      if (!account) {
        throw new Error(`No account found for user ${command.userId}`);
      }

      // Create order in database with NEW status (per schema.prisma default)
      // Use assetId and accountId instead of symbol
      const order = await this.prisma.order.create({
        data: {
          id: orderId,
          userId: command.userId,
          accountId: account.id,
          assetId: asset.id,
          side: command.side,
          type: command.type,
          quantity: command.quantity,
          price: command.price,
          stopPrice: command.stopPrice,
          filledQuantity: 0, // Initialize numeric field
          timeInForce: command.timeInForce,
          status: 'NEW', // Valid enum per schema.prisma
          clientOrderId: command.clientOrderId,
        },
      });

      this.logger.log(`Order ${orderId} created with status NEW`);

      // Publish ORDER_CREATED event
      await this.eventPublisher.publishOrderCreated({
        orderId: order.id,
        userId: order.userId,
        symbol: command.symbol, // Event still uses symbol for readability
        side: order.side,
        type: order.type,
        quantity: order.quantity.toString(),
        price: order.price?.toString(),
        stopPrice: order.stopPrice?.toString(),
        timeInForce: order.timeInForce,
        timestamp: Date.now(),
      });

      return { orderId: order.id };
    } catch (error) {
      this.logger.error(`Failed to create order: ${(error as Error).message}`);
      throw error;
    }
  }
}
