import { Controller, Get, Logger, Inject, UseGuards, Req } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { OAuth2Guard, RequireScopes } from '../auth/oauth2.guard';

@Controller('accounts')
@UseGuards(OAuth2Guard)
export class AccountsController {
  private readonly logger = new Logger(AccountsController.name);

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  @Get()
  @RequireScopes('read_account')
  async getAccounts(@Req() req: any) {
    try {
      // Extract userId from authenticated OAuth2 token
      const userId = req.user.userId;

      this.logger.log(`Fetching accounts for user: ${userId}`);

      // Send RPC request to portfolio-service via Kafka
      const response$ = this.kafkaClient.send('portfolio.get_accounts', { userId });
      
      const accounts = await firstValueFrom(
        response$.pipe(timeout(5000))
      ).catch(error => {
        this.logger.error('Failed to fetch accounts from portfolio service:', error);
        return [];
      });

      // Shape response per TradingView Broker API spec
      const formattedAccounts = Array.isArray(accounts) ? accounts.map((account: any) => ({
        id: account.id,
        name: `${account.type} Account`,
        currency: account.currency,
        balance: parseFloat(account.balances?.[0]?.total || '0'),
        equity: parseFloat(account.balances?.[0]?.total || '0'),
        unrealizedPl: 0, // TODO: Calculate from open positions
        type: account.type.toLowerCase(),
      })) : [];

      this.logger.log(`Returning ${formattedAccounts.length} accounts`);

      return {
        s: 'ok',
        d: formattedAccounts,
      };
    } catch (error) {
      this.logger.error('Error fetching accounts:', error);
      return {
        s: 'error',
        errmsg: 'Failed to fetch accounts',
      };
    }
  }
}
