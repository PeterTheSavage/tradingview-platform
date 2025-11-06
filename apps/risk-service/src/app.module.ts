import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { MarginCalculatorService } from './calculators/margin-calculator.service';
import { PreTradeCheckHandler } from './handlers/pre-trade-check.handler';
import { LiquidationMonitorService } from './handlers/liquidation-monitor.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ScheduleModule.forRoot(),
    ClientsModule.register([
      {
        name: 'KAFKA_CLIENT',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'risk-service-producer',
            brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
          },
        },
      },
    ]),
  ],
  controllers: [PreTradeCheckHandler],
  providers: [
    MarginCalculatorService,
    PreTradeCheckHandler,
    LiquidationMonitorService,
  ],
})
export class AppModule {}
