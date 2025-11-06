import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { TradeExecutionHandler } from './handlers/trade-execution.handler';
import { PnLCalculatorService } from './calculators/pnl-calculator.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ClientsModule.register([
      {
        name: 'KAFKA_CLIENT',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'portfolio-service-producer',
            brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
          },
        },
      },
    ]),
  ],
  controllers: [TradeExecutionHandler],
  providers: [
    TradeExecutionHandler,
    PnLCalculatorService,
  ],
})
export class AppModule {}
