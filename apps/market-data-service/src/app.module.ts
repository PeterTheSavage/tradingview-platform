import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BybitIngestorService } from './ingestors/bybit-ingestor.service';
import { CandleAggregatorService } from './aggregators/candle-aggregator.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
  ],
  controllers: [],
  providers: [BybitIngestorService, CandleAggregatorService],
})
export class AppModule {}
