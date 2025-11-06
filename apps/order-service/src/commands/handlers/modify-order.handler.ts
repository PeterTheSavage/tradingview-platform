import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { ModifyOrderCommand } from '../modify-order.command';
import { PrismaService } from '../../services/prisma.service';
import { EventPublisher } from '../../services/event-publisher.service';

@CommandHandler(ModifyOrderCommand)
export class ModifyOrderCommandHandler implements ICommandHandler<ModifyOrderCommand> {
  private readonly logger = new Logger(ModifyOrderCommandHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventPublisher: EventPublisher,
  ) {}

  async execute(command: ModifyOrderCommand): Promise<{ success: boolean }> {
    this.logger.log(`Modifying order ${command.orderId} for user ${command.userId}`);

    try {
      // Verify order exists and belongs to user
      const order = await this.prisma.order.findFirst({
        where: {
          id: command.orderId,
          userId: command.userId,
        },
      });

      if (!order) {
        throw new Error(`Order ${command.orderId} not found or access denied`);
      }

      // Check if order can be modified
      if (['FILLED', 'CANCELLED', 'EXPIRED', 'REJECTED'].includes(order.status)) {
        throw new Error(`Order ${command.orderId} cannot be modified (status: ${order.status})`);
      }

      // Build update data
      const updateData: any = {};
      if (command.quantity) updateData.quantity = command.quantity;
      if (command.price) updateData.price = command.price;

      // Update order
      await this.prisma.order.update({
        where: { id: command.orderId },
        data: updateData,
      });

      this.logger.log(`Order ${command.orderId} modified`);

      // Publish ORDER_MODIFIED event
      await this.eventPublisher.publishOrderModified({
        orderId: command.orderId,
        userId: command.userId,
        quantity: command.quantity,
        price: command.price,
        timestamp: Date.now(),
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Failed to modify order: ${(error as Error).message}`);
      throw error;
    }
  }
}
