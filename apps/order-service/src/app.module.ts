import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { CreateOrderCommandHandler } from './commands/handlers/create-order.handler';
import { CancelOrderCommandHandler } from './commands/handlers/cancel-order.handler';
import { ModifyOrderCommandHandler } from './commands/handlers/modify-order.handler';
import { OrderSaga } from './sagas/order.saga';
import { OrdersConsumer } from './kafka/orders.consumer';
import { PrismaService } from './services/prisma.service';
import { EventPublisher } from './services/event-publisher.service';

const CommandHandlers = [
  CreateOrderCommandHandler,
  CancelOrderCommandHandler,
  ModifyOrderCommandHandler,
];

const EventHandlers = [];

const Sagas = [OrderSaga];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    CqrsModule,
    ClientsModule.register([
      {
        name: 'KAFKA_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'order-service',
            brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
          },
          consumer: {
            groupId: 'order-service-consumer',
          },
        },
      },
    ]),
  ],
  controllers: [],
  providers: [
    PrismaService,
    EventPublisher,
    OrdersConsumer,
    ...CommandHandlers,
    ...EventHandlers,
    ...Sagas,
  ],
})
export class AppModule {}
