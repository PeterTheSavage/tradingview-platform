import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { OAuthController } from './auth/oauth.controller';
import { ConfigController } from './controllers/config.controller';
import { AccountsController } from './controllers/accounts.controller';
import { OrdersController } from './controllers/orders.controller';
import { StreamingController } from './controllers/streaming.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'tradingview-integration',
              brokers: configService.get('KAFKA_BROKERS', 'localhost:9092').split(','),
            },
            consumer: {
              groupId: 'tradingview-integration-consumer',
            },
          },
        }),
        inject: [ConfigService],
      },
    ]),
  ],
  controllers: [
    OAuthController,
    ConfigController,
    AccountsController,
    OrdersController,
    StreamingController,
  ],
  providers: [],
})
export class AppModule {}
