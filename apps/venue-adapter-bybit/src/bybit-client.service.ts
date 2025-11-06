import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import * as crypto from 'crypto';
import { decryptIfNeeded, scrubSecrets } from '@trading-platform/config';

@Injectable()
export class BybitClientService {
  private readonly logger = new Logger(BybitClientService.name);
  private client: AxiosInstance;
  private apiKey: string;
  private apiSecret: string;
  private baseUrl: string;
  private readonly recvWindow = '5000';
  private readonly maxRetries = 3;
  private readonly baseDelay = 1000;

  constructor(private readonly configService: ConfigService) {
    const isTestnet = this.configService.get('BYBIT_USE_TESTNET') === 'true';
    // Decrypt API credentials if encrypted
    this.apiKey = decryptIfNeeded(this.configService.get('BYBIT_API_KEY', ''));
    this.apiSecret = decryptIfNeeded(this.configService.get('BYBIT_API_SECRET', ''));
    this.baseUrl = isTestnet
      ? 'https://api-testnet.bybit.com'
      : 'https://api.bybit.com';

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
    });
  }

  private generateSignature(timestamp: number, recvWindow: string, paramsStr: string): string {
    // Bybit API v5 signature: timestamp + apiKey + recvWindow + (queryString|body)
    const message = `${timestamp}${this.apiKey}${recvWindow}${paramsStr}`;
    return crypto.createHmac('sha256', this.apiSecret).update(message).digest('hex');
  }

  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    retries: number = this.maxRetries,
  ): Promise<T> {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        return await requestFn();
      } catch (error: any) {
        const status = error?.response?.status;
        const isRetryable = status === 429 || (status >= 500 && status < 600);
        
        if (!isRetryable || attempt === retries - 1) {
          // Map Bybit errors to internal codes
          if (error?.response?.data?.retCode) {
            const bybitCode = error.response.data.retCode;
            const bybitMsg = error.response.data.retMsg || 'Unknown error';
            // Scrub sensitive data from error logs
            const scrubbedError = scrubSecrets(error?.response?.data);
            this.logger.error(`Bybit API error: ${bybitCode} - ${bybitMsg}`, scrubbedError);
            throw new Error(`BYBIT_ERROR_${bybitCode}: ${bybitMsg}`);
          }
          // Scrub sensitive data before throwing
          const scrubbedError = scrubSecrets(error);
          this.logger.error('Bybit request failed:', scrubbedError);
          throw error;
        }

        // Exponential backoff
        const delay = this.baseDelay * Math.pow(2, attempt);
        this.logger.warn(`Request failed (${status}), retrying in ${delay}ms... (attempt ${attempt + 1}/${retries})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
    throw new Error('Max retries exceeded');
  }

  async placeOrder(params: any): Promise<any> {
    return this.retryRequest(async () => {
      const timestamp = Date.now();
      const bodyStr = JSON.stringify(params);
      const signature = this.generateSignature(timestamp, this.recvWindow, bodyStr);

      const response = await this.client.post('/v5/order/create', params, {
        headers: {
          'X-BAPI-API-KEY': this.apiKey,
          'X-BAPI-SIGN': signature,
          'X-BAPI-TIMESTAMP': timestamp.toString(),
          'X-BAPI-RECV-WINDOW': this.recvWindow,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    });
  }

  async cancelOrder(orderId: string, symbol: string): Promise<any> {
    return this.retryRequest(async () => {
      const timestamp = Date.now();
      const params = { orderId, symbol };
      const bodyStr = JSON.stringify(params);
      const signature = this.generateSignature(timestamp, this.recvWindow, bodyStr);

      const response = await this.client.post('/v5/order/cancel', params, {
        headers: {
          'X-BAPI-API-KEY': this.apiKey,
          'X-BAPI-SIGN': signature,
          'X-BAPI-TIMESTAMP': timestamp.toString(),
          'X-BAPI-RECV-WINDOW': this.recvWindow,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    });
  }

  async getOrderStatus(orderId: string, symbol: string): Promise<any> {
    return this.retryRequest(async () => {
      const timestamp = Date.now();
      const params: Record<string, string> = { orderId, symbol };
      // For GET requests, use query string format
      const sortedKeys = Object.keys(params).sort();
      const queryString = sortedKeys.map(key => `${key}=${params[key]}`).join('&');
      const signature = this.generateSignature(timestamp, this.recvWindow, queryString);

      const response = await this.client.get('/v5/order/realtime', {
        params,
        headers: {
          'X-BAPI-API-KEY': this.apiKey,
          'X-BAPI-SIGN': signature,
          'X-BAPI-TIMESTAMP': timestamp.toString(),
          'X-BAPI-RECV-WINDOW': this.recvWindow,
        },
      });

      return response.data;
    });
  }

  async amendOrder(params: {
    category: string;
    symbol: string;
    orderId: string;
    qty?: string;
    price?: string;
  }): Promise<any> {
    return this.retryRequest(async () => {
      const timestamp = Date.now();
      const bodyStr = JSON.stringify(params);
      const signature = this.generateSignature(timestamp, this.recvWindow, bodyStr);

      const response = await this.client.post('/v5/order/amend', params, {
        headers: {
          'X-BAPI-API-KEY': this.apiKey,
          'X-BAPI-SIGN': signature,
          'X-BAPI-TIMESTAMP': timestamp.toString(),
          'X-BAPI-RECV-WINDOW': this.recvWindow,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    });
  }
}
