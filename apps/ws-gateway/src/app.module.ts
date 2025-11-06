import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MarketDataGateway } from './market-data/market-data.gateway';
import { UserDataGateway } from './user-data/user-data.gateway';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
  ],
  controllers: [],
  providers: [MarketDataGateway, UserDataGateway],
})
export class AppModule {}
