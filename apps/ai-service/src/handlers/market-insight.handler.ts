import { Injectable, Logger } from '@nestjs/common';
import { EventPattern } from '@nestjs/microservices';
import { OpenAIClientService } from '../openai-client.service';

@Injectable()
export class MarketInsightHandler {
  private readonly logger = new Logger(MarketInsightHandler.name);

  constructor(private readonly openaiClient: OpenAIClientService) {}

  @EventPattern('ai.market_insight.request')
  async handleMarketInsightRequest(data: any) {
    this.logger.log(`Generating market insight for ${data.symbol}`);

    try {
      const messages = [
        {
          role: 'system',
          content: 'You are a cryptocurrency market analyst. Provide concise market insights based on the data provided.',
        },
        {
          role: 'user',
          content: `Analyze the market data for ${data.symbol}: ${JSON.stringify(data.marketData)}`,
        },
      ];

      const insight = await this.openaiClient.chatCompletion(messages, {
        maxTokens: 300,
        temperature: 0.5,
      });

      // TODO: Publish insight to Kafka or store in database
      this.logger.log(`Generated insight: ${insight.substring(0, 100)}...`);

      return { symbol: data.symbol, insight, timestamp: new Date().toISOString() };
    } catch (error) {
      this.logger.error('Failed to generate market insight:', error);
      throw error;
    }
  }
}
