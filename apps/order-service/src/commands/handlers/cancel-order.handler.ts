import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { CancelOrderCommand } from '../cancel-order.command';
import { PrismaService } from '../../services/prisma.service';
import { EventPublisher } from '../../services/event-publisher.service';

@CommandHandler(CancelOrderCommand)
export class CancelOrderCommandHandler implements ICommandHandler<CancelOrderCommand> {
  private readonly logger = new Logger(CancelOrderCommandHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventPublisher: EventPublisher,
  ) {}

  async execute(command: CancelOrderCommand): Promise<{ success: boolean }> {
    this.logger.log(`Cancelling order ${command.orderId} for user ${command.userId}`);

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

      // Check if order can be cancelled
      if (['FILLED', 'CANCELLED', 'EXPIRED', 'REJECTED'].includes(order.status)) {
        throw new Error(`Order ${command.orderId} cannot be cancelled (status: ${order.status})`);
      }

      // Update order status to CANCELLING
      await this.prisma.order.update({
        where: { id: command.orderId },
        data: { status: 'CANCELLING' },
      });

      this.logger.log(`Order ${command.orderId} marked as CANCELLING`);

      // Publish ORDER_CANCELLED event
      await this.eventPublisher.publishOrderCancelled({
        orderId: command.orderId,
        userId: command.userId,
        timestamp: Date.now(),
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Failed to cancel order: ${(error as Error).message}`);
      throw error;
    }
  }
}
