import { Controller, Get, Param, UseGuards, Logger, BadRequestException } from '@nestjs/common';
import prisma from '@trading-platform/database';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../auth/decorators/public.decorator';
import axios from 'axios';

@Controller('ai')
export class AiController {
  private readonly logger = new Logger(InsightsController.name);
  private readonly prisma = prisma;

  @Get('insights/:symbol')
  @Public() // Allow public access for AI insights
  async getInsights(@Param('symbol') symbol: string) {
    this.logger.log(`Fetching AI insights for ${symbol}`);

    // Validate symbol exists
    const asset = await this.prisma.asset.findUnique({
      where: { symbol },
    });

    if (!asset) {
      throw new BadRequestException(`Symbol ${symbol} not found`);
    }

    // Get AI config
    const aiConfig = await this.prisma.aIConfig.findFirst({
      where: { enabled: true },
      orderBy: { updatedAt: 'desc' },
    });

    if (!aiConfig) {
      throw new BadRequestException('AI service not configured');
    }

    try {
      // Call AI service (adjust URL based on your setup)
      const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://ai-service:3006';
      const response = await axios.post(
        `${aiServiceUrl}/analyze`,
        {
          symbol,
          includeMarketData: true,
        },
        {
          timeout: 30000,
        }
      );

      return {
        symbol,
        analysis: response.data.analysis || 'No analysis available',
        sentiment: response.data.sentiment || 'NEUTRAL',
        confidence: response.data.confidence || 0.5,
        keyPoints: response.data.keyPoints || [],
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      this.logger.error(`AI service error: ${error.message}`);
      
      // Return fallback response
      return {
        symbol,
        analysis: 'AI analysis temporarily unavailable',
        sentiment: 'NEUTRAL',
        confidence: 0,
        keyPoints: ['Service temporarily unavailable'],
        timestamp: new Date().toISOString(),
      };
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
