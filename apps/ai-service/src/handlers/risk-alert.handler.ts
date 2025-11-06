import { Injectable, Logger } from '@nestjs/common';
import { EventPattern } from '@nestjs/microservices';
import { OpenAIClientService } from '../openai-client.service';

@Injectable()
export class RiskAlertHandler {
  private readonly logger = new Logger(RiskAlertHandler.name);

  constructor(private readonly openaiClient: OpenAIClientService) {}

  @EventPattern('ai.risk_alert.request')
  async handleRiskAlertRequest(data: any) {
    this.logger.log(`Analyzing risk for position ${data.positionId}`);

    try {
      const messages = [
        {
          role: 'system',
          content: 'You are a risk management AI. Analyze position risks and provide actionable alerts.',
        },
        {
          role: 'user',
          content: `Analyze this position: Symbol=${data.symbol}, Size=${data.size}, Entry=${data.entryPrice}, Current=${data.currentPrice}, Leverage=${data.leverage}x, Margin Ratio=${data.marginRatio}%`,
        },
      ];

      const analysis = await this.openaiClient.chatCompletion(messages, {
        maxTokens: 200,
        temperature: 0.3,
      });

      this.logger.log(`Risk analysis completed: ${analysis.substring(0, 100)}...`);

      // TODO: Emit risk alert event if needed
      return {
        positionId: data.positionId,
        riskLevel: this.assessRiskLevel(data.marginRatio),
        analysis,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to analyze risk:', error);
      throw error;
    }
  }

  private assessRiskLevel(marginRatio: number): string {
    if (marginRatio < 20) return 'CRITICAL';
    if (marginRatio < 40) return 'HIGH';
    if (marginRatio < 60) return 'MEDIUM';
    return 'LOW';
  }
}
