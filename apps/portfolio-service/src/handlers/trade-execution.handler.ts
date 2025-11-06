import { Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, ClientKafka } from '@nestjs/microservices';
import prisma from '@trading-platform/database';
import { KAFKA_TOPICS } from '@trading-platform/kafka-events';
import Decimal from 'decimal.js';
import Redis from 'ioredis';

interface ExecutionMessage {
  eventType: 'ORDER_FILLED' | 'ORDER_PARTIALLY_FILLED';
  eventId: string;
  timestamp: number;
  data: {
    orderId: string;
    venueOrderId: string;
    userId: string;
    accountId: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    quantity?: string;
    filledQuantity?: string;
    price: string;
    fee: string;
    feeCurrency: string;
    venueExecutionId: string;
    filledAt: number;
  };
}

@Controller()
export class TradeExecutionHandler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TradeExecutionHandler.name);
  private redis: Redis;
  private processedExecIds = new Set<string>(); // Idempotency

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.redis = new Redis(redisUrl);

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  async onModuleInit() {
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected');
  }

  async onModuleDestroy() {
    await this.kafkaClient.close();
    await this.redis.quit();
    this.logger.log('Kafka and Redis clients closed');
  }

  @MessagePattern(KAFKA_TOPICS.EXECUTIONS)
  async handleExecution(@Payload() message: ExecutionMessage) {
    const execId = message.data.venueExecutionId;

    // Idempotency check
    if (this.processedExecIds.has(execId)) {
      this.logger.debug(`Execution ${execId} already processed, skipping`);
      return;
    }

    this.logger.log(
      `Processing execution ${execId} for order ${message.data.orderId}, ` +
      `symbol ${message.data.symbol}, qty ${message.data.quantity || message.data.filledQuantity}`
    );

    try {
      await this.processExecution(message);

      // Mark as processed
      this.processedExecIds.add(execId);
      
      // Clean up old processed IDs
      if (this.processedExecIds.size > 10000) {
        const toDelete = Array.from(this.processedExecIds).slice(0, 1000);
        toDelete.forEach(id => this.processedExecIds.delete(id));
      }

    } catch (error: any) {
      this.logger.error(
        `Error processing execution ${execId}: ${error.message}`,
        error.stack
      );
      // Could implement retry logic here
      throw error;
    }
  }

  private async processExecution(message: ExecutionMessage) {
    const { data } = message;
    const quantity = new Decimal(data.quantity || data.filledQuantity || '0');
    const price = new Decimal(data.price);
    const fee = new Decimal(data.fee);

    // Use database transaction for atomicity
    await prisma.$transaction(async (tx: any) => {
      // 1. Get order and asset information
      const order = await tx.order.findUnique({
        where: { id: data.orderId },
        include: { asset: true },
      });

      if (!order) {
        throw new Error(`Order ${data.orderId} not found`);
      }

      // 2. Create Trade record
      const trade = await tx.trade.create({
        data: {
          orderId: data.orderId,
          userId: data.userId,
          accountId: data.accountId,
          assetId: order.assetId,
          quantity: quantity.toFixed(18),
          price: price.toFixed(18),
          fee: fee.toFixed(18),
          feeCurrency: data.feeCurrency,
          side: data.side,
          venueTradeId: data.venueExecutionId,
          occurredAt: new Date(data.filledAt),
        },
      });

      this.logger.log(`Created trade ${trade.id} for execution ${data.venueExecutionId}`);

      // 3. Update or create Position
      const positionSide = data.side === 'BUY' ? 'LONG' : 'SHORT';
      const existingPosition = await tx.position.findFirst({
        where: {
          userId: data.userId,
          accountId: data.accountId,
          assetId: order.assetId,
        },
      });

      let realizedPnL = new Decimal(0);
      let updatedPosition;

      if (existingPosition) {
        const existingQty = new Decimal(existingPosition.quantity);
        const existingEntryPrice = new Decimal(existingPosition.entryPrice);
        const existingRealizedPnL = new Decimal(existingPosition.realizedPnL);

        // Check if this trade changes position direction (close or reverse)
        const isSameDirection = existingPosition.side === positionSide;

        if (isSameDirection) {
          // Adding to position - calculate new weighted average entry price
          const totalQty = existingQty.add(quantity);
          const totalCost = existingQty.mul(existingEntryPrice).add(quantity.mul(price));
          const newEntryPrice = totalCost.div(totalQty);

          updatedPosition = await tx.position.update({
            where: { id: existingPosition.id },
            data: {
              quantity: totalQty.toFixed(18),
              entryPrice: newEntryPrice.toFixed(18),
              updatedAt: new Date(),
            },
          });
        } else {
          // Closing or reversing position - calculate realized PnL using FIFO
          if (quantity.lte(existingQty)) {
            // Partial or full close
            realizedPnL = this.calculateRealizedPnL(
              existingPosition.side,
              existingEntryPrice,
              price,
              quantity
            );

            const remainingQty = existingQty.sub(quantity);

            if (remainingQty.eq(0)) {
              // Fully closed position
              updatedPosition = await tx.position.update({
                where: { id: existingPosition.id },
                data: {
                  quantity: '0',
                  realizedPnL: existingRealizedPnL.add(realizedPnL).toFixed(18),
                  updatedAt: new Date(),
                },
              });
            } else {
              // Partially closed
              updatedPosition = await tx.position.update({
                where: { id: existingPosition.id },
                data: {
                  quantity: remainingQty.toFixed(18),
                  realizedPnL: existingRealizedPnL.add(realizedPnL).toFixed(18),
                  updatedAt: new Date(),
                },
              });
            }
          } else {
            // Reverse position
            const closeQty = existingQty;
            const openQty = quantity.sub(existingQty);

            realizedPnL = this.calculateRealizedPnL(
              existingPosition.side,
              existingEntryPrice,
              price,
              closeQty
            );

            updatedPosition = await tx.position.update({
              where: { id: existingPosition.id },
              data: {
                side: positionSide,
                quantity: openQty.toFixed(18),
                entryPrice: price.toFixed(18),
                realizedPnL: existingRealizedPnL.add(realizedPnL).toFixed(18),
                updatedAt: new Date(),
              },
            });
          }
        }
      } else {
        // New position
        const leverage = 20; // Default, should be from order
        const notional = quantity.mul(price);
        const margin = notional.div(leverage);

        updatedPosition = await tx.position.create({
          data: {
            userId: data.userId,
            accountId: data.accountId,
            assetId: order.assetId,
            side: positionSide,
            quantity: quantity.toFixed(18),
            entryPrice: price.toFixed(18),
            markPrice: price.toFixed(18),
            margin: margin.toFixed(18),
            leverage,
            maintenanceMargin: notional.mul(0.005).toFixed(18), // 0.5% MMR
            marginRatio: '0.005',
            unrealizedPnL: '0',
            realizedPnL: '0',
          },
        });
      }

      // 4. Create double-entry ledger entries
      const batchId = `trade-${data.venueExecutionId}`;
      const tradeValue = quantity.mul(price);
      const baseCurrency = order.asset.symbol.replace('USDT', ''); // e.g., BTC from BTCUSDT

      // Get or create ledger accounts
      const cashAccount = await tx.ledgerAccount.findFirst({
        where: {
          accountId: data.accountId,
          currency: 'USDT',
          type: 'CASH',
        },
      }) || await tx.ledgerAccount.create({
        data: {
          accountId: data.accountId,
          currency: 'USDT',
          type: 'CASH',
          balance: '0',
        },
      });

      const assetAccount = await tx.ledgerAccount.findFirst({
        where: {
          accountId: data.accountId,
          currency: baseCurrency,
          type: 'ASSET',
        },
      }) || await tx.ledgerAccount.create({
        data: {
          accountId: data.accountId,
          currency: baseCurrency,
          type: 'ASSET',
          balance: '0',
        },
      });

      // Create paired ledger entries based on trade side
      if (data.side === 'BUY') {
        // BUY: DEBIT asset (increase), CREDIT cash (decrease)
        await tx.ledgerEntry.create({
          data: {
            ledgerAccountId: assetAccount.id,
            type: 'DEBIT',
            amount: quantity.toFixed(18),
            batchId,
            description: `Buy ${quantity} ${order.asset.symbol} @ ${price}`,
            reference: data.orderId,
            referenceType: 'TRADE',
          },
        });

        await tx.ledgerEntry.create({
          data: {
            ledgerAccountId: cashAccount.id,
            type: 'CREDIT',
            amount: tradeValue.toFixed(18),
            batchId,
            description: `Buy ${quantity} ${order.asset.symbol} @ ${price}`,
            reference: data.orderId,
            referenceType: 'TRADE',
          },
        });

        // Fee entry (CREDIT cash)
        if (fee.gt(0)) {
          await tx.ledgerEntry.create({
            data: {
              ledgerAccountId: cashAccount.id,
              type: 'CREDIT',
              amount: fee.toFixed(18),
              batchId,
              description: `Trading fee for ${order.asset.symbol}`,
              reference: data.venueExecutionId,
              referenceType: 'FEE',
            },
          });
        }

        // Update ledger account balances
        await tx.ledgerAccount.update({
          where: { id: assetAccount.id },
          data: {
            balance: new Decimal(assetAccount.balance).add(quantity).toFixed(18),
          },
        });

        await tx.ledgerAccount.update({
          where: { id: cashAccount.id },
          data: {
            balance: new Decimal(cashAccount.balance).sub(tradeValue).sub(fee).toFixed(18),
          },
        });
      } else {
        // SELL: CREDIT asset (decrease), DEBIT cash (increase)
        await tx.ledgerEntry.create({
          data: {
            ledgerAccountId: assetAccount.id,
            type: 'CREDIT',
            amount: quantity.toFixed(18),
            batchId,
            description: `Sell ${quantity} ${order.asset.symbol} @ ${price}`,
            reference: data.orderId,
            referenceType: 'TRADE',
          },
        });

        await tx.ledgerEntry.create({
          data: {
            ledgerAccountId: cashAccount.id,
            type: 'DEBIT',
            amount: tradeValue.toFixed(18),
            batchId,
            description: `Sell ${quantity} ${order.asset.symbol} @ ${price}`,
            reference: data.orderId,
            referenceType: 'TRADE',
          },
        });

        // Fee entry (CREDIT cash)
        if (fee.gt(0)) {
          await tx.ledgerEntry.create({
            data: {
              ledgerAccountId: cashAccount.id,
              type: 'CREDIT',
              amount: fee.toFixed(18),
              batchId,
              description: `Trading fee for ${order.asset.symbol}`,
              reference: data.venueExecutionId,
              referenceType: 'FEE',
            },
          });
        }

        // Update ledger account balances
        await tx.ledgerAccount.update({
          where: { id: assetAccount.id },
          data: {
            balance: new Decimal(assetAccount.balance).sub(quantity).toFixed(18),
          },
        });

        await tx.ledgerAccount.update({
          where: { id: cashAccount.id },
          data: {
            balance: new Decimal(cashAccount.balance).add(tradeValue).sub(fee).toFixed(18),
          },
        });
      }

      this.logger.log(
        `Created ledger entries for trade ${trade.id}: ` +
        `${data.side} ${quantity} ${order.asset.symbol} @ ${price}, ` +
        `batchId=${batchId}`
      );

      // 5. Update Trade with realized PnL
      if (!realizedPnL.eq(0)) {
        await tx.trade.update({
          where: { id: trade.id },
          data: { realizedPnL: realizedPnL.toFixed(18) },
        });
      }

      // 5. Update Balance
      const totalCost = quantity.mul(price).add(fee);
      
      if (data.side === 'BUY') {
        // Buying: deduct from available balance
        await tx.balance.updateMany({
          where: {
            accountId: data.accountId,
            currency: 'USDT',
          },
          data: {
            available: { decrement: totalCost.toFixed(18) },
            total: { decrement: totalCost.toFixed(18) },
          },
        });
      } else {
        // Selling: add to available balance (minus fees)
        const proceeds = quantity.mul(price).sub(fee);
        await tx.balance.updateMany({
          where: {
            accountId: data.accountId,
            currency: 'USDT',
          },
          data: {
            available: { increment: proceeds.toFixed(18) },
            total: { increment: proceeds.toFixed(18) },
          },
        });
      }

      // 6. Update Order status
      const newFilledQty = new Decimal(order.filledQuantity).add(quantity);
      const orderQty = new Decimal(order.quantity);
      const isFullyFilled = newFilledQty.gte(orderQty);

      await tx.order.update({
        where: { id: data.orderId },
        data: {
          filledQuantity: newFilledQty.toFixed(18),
          avgFillPrice: price.toFixed(18), // Simplified, should calculate weighted avg
          status: isFullyFilled ? 'FILLED' : 'PARTIALLY_FILLED',
          updatedAt: new Date(),
        },
      });

      this.logger.log(
        `Updated position ${updatedPosition.id}, ` +
        `qty=${updatedPosition.quantity}, entry=${updatedPosition.entryPrice}, ` +
        `realizedPnL=${realizedPnL.toFixed(2)}`
      );
    });

    // 7. Emit events to Kafka for other services
    this.kafkaClient.emit('portfolio-events', {
      eventType: 'POSITION_UPDATED',
      eventId: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      data: {
        userId: data.userId,
        accountId: data.accountId,
        symbol: data.symbol,
      },
    });

    // 8. Publish to Redis for WebSocket real-time updates
    await this.publishToRedis(data.userId, data.accountId, data.symbol);
  }

  private calculateRealizedPnL(
    positionSide: string,
    entryPrice: Decimal,
    exitPrice: Decimal,
    quantity: Decimal
  ): Decimal {
    if (positionSide === 'LONG') {
      // Long PnL = (Exit Price - Entry Price) * Quantity
      return exitPrice.sub(entryPrice).mul(quantity);
    } else {
      // Short PnL = (Entry Price - Exit Price) * Quantity
      return entryPrice.sub(exitPrice).mul(quantity);
    }
  }

  private async publishToRedis(userId: string, accountId: string, symbol: string) {
    try {
      // Fetch updated position
      const position = await prisma.position.findFirst({
        where: { userId, accountId, asset: { symbol } },
        include: { asset: true },
      });

      if (position) {
        await this.redis.publish(
          `user:${userId}:positions`,
          JSON.stringify({
            type: 'position_update',
            data: {
              id: position.id,
              symbol: position.asset.symbol,
              side: position.side,
              quantity: position.quantity.toString(),
              entryPrice: position.entryPrice.toString(),
              unrealizedPnL: position.unrealizedPnL.toString(),
              realizedPnL: position.realizedPnL.toString(),
            },
            timestamp: Date.now(),
          })
        );
      }

      // Fetch updated balance
      const balance = await prisma.balance.findFirst({
        where: { accountId, currency: 'USDT' },
      });

      if (balance) {
        await this.redis.publish(
          `user:${userId}:balances`,
          JSON.stringify({
            type: 'balance_update',
            data: {
              currency: balance.currency,
              available: balance.available.toString(),
              total: balance.total.toString(),
            },
            timestamp: Date.now(),
          })
        );
      }
    } catch (error: any) {
      this.logger.error(`Error publishing to Redis: ${error.message}`);
    }
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
