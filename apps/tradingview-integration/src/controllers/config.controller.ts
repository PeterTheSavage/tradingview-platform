import { Controller, Get, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Controller('config')
export class ConfigController {
  private readonly logger = new Logger(ConfigController.name);
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  @Get()
  async getConfig() {
    try {
      // Fetch enabled symbols from database
      const assets = await this.prisma.asset.findMany({
        where: {
          enabled: true,
          assetClass: 'LINEAR_PERPETUAL',
        },
        select: {
          symbol: true,
          name: true,
          baseCoin: true,
          quoteCoin: true,
        },
      });

      const symbols = assets.map(asset => ({
        symbol: asset.symbol,
        description: asset.name,
        type: 'crypto',
        session: '24x7',
        timezone: 'Etc/UTC',
        minmov: 1,
        pricescale: 100,
        has_intraday: true,
        has_daily: true,
        has_weekly_and_monthly: true,
        supported_resolutions: ['1', '5', '15', '30', '60', '240', 'D', 'W'],
      }));

      this.logger.log(`Config endpoint called, returning ${symbols.length} symbols`);

      // TradingView Broker API v1.9.2 config endpoint
      return {
        supportedBrokers: ['crypto_futures'],
        supportedOrderTypes: ['market', 'limit', 'stop', 'stoplimit'],
        supportedTimeInForce: ['gtc', 'ioc', 'fok'],
        supportedOrderDurations: ['gtc', 'day'],
        supportsSideChange: true,
        supportsModifyDuration: true,
        supportsModifyOrderPrice: true,
        supportsPLUpdate: true,
        supportsOrderBrackets: false,
        supportsPositions: true,
        supportsMarketBrackets: false,
        supportsTrailingStop: false,
        supportsClosePosition: true,
        supportsReducePosition: false,
        supportsReversePosition: false,
        supportsBrackets: false,
        supportsBracketsToExistingOrder: false,
        supportsEditAmount: true,
        supportsLevel2Data: true,
        supportsBalances: true,
        supportsOrderHistory: true,
        supportsExecutions: true,
        supportsTrades: true,
        supportsPartialClosePosition: false,
        supportsMarginBrackets: false,
        supportsModifyBrackets: false,
        supportsDOM: false,
        supportsDisplayBrokerNameInSymbolSearch: false,
        supportsTradeBrackets: false,
        durations: [
          { id: 'gtc', name: 'Good till cancel', hasDatePicker: false, hasTimePicker: false },
          { id: 'day', name: 'Day', hasDatePicker: false, hasTimePicker: false },
        ],
        orderTypes: [
          { id: 'market', name: 'Market', supportsTakeProfit: false, supportsStopLoss: false },
          { id: 'limit', name: 'Limit', supportsTakeProfit: false, supportsStopLoss: false },
          { id: 'stop', name: 'Stop', supportsTakeProfit: false, supportsStopLoss: false },
          { id: 'stoplimit', name: 'Stop Limit', supportsTakeProfit: false, supportsStopLoss: false },
        ],
        streaming: {
          orders: `${process.env.TRADINGVIEW_INTEGRATION_URL || 'http://localhost:3002'}/api/v1/stream/orders`,
          positions: `${process.env.TRADINGVIEW_INTEGRATION_URL || 'http://localhost:3002'}/api/v1/stream/positions`,
          balances: `${process.env.TRADINGVIEW_INTEGRATION_URL || 'http://localhost:3002'}/api/v1/stream/balances`,
        },
      };
    } catch (error) {
      this.logger.error('Error fetching config:', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
