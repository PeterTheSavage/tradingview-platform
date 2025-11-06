import { Injectable, Logger, OnModuleInit, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientKafka } from '@nestjs/microservices';
import WebSocket from 'ws';
import * as crypto from 'crypto';
import Redis from 'ioredis';
import { createOrderEvent, OrderFilledEvent, OrderPartiallyFilledEvent, KAFKA_TOPICS } from '@trading-platform/kafka-events';
import { OrderSide } from '@trading-platform/shared-types';

@Injectable()
export class BybitExecutionStreamService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BybitExecutionStreamService.name);
  private ws: WebSocket | null = null;
  private apiKey: string;
  private apiSecret: string;
  private wsUrl: string;
  private redis: Redis;
  // recvWindow not used for WebSocket auth
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private processedExecIds = new Set<string>(); // For idempotency
  private authenticated = false;

  constructor(
    private readonly configService: ConfigService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    const isTestnet = this.configService.get('BYBIT_USE_TESTNET') === 'true';
    this.apiKey = this.configService.get('BYBIT_API_KEY', '');
    this.apiSecret = this.configService.get('BYBIT_API_SECRET', '');
    this.wsUrl = isTestnet
      ? 'wss://stream-testnet.bybit.com/v5/private'
      : 'wss://stream.bybit.com/v5/private';
    
    // Initialize Redis for order ID mapping
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl, {
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  async onModuleInit() {
    // Connect Kafka client
    await this.kafkaClient.connect();
    this.logger.log('Kafka client connected');

    if (!this.apiKey || !this.apiSecret) {
      this.logger.warn('Bybit API credentials not configured, execution stream disabled');
      return;
    }
    this.connect();
  }

  private connect() {
    this.logger.log(`Connecting to Bybit execution stream (attempt ${this.reconnectAttempts + 1})...`);

    this.ws = new WebSocket(this.wsUrl);

    this.ws.on('open', () => {
      this.logger.log('Connected to Bybit private WebSocket');
      this.authenticated = false;
      this.authenticate();
    });

    this.ws.on('message', (data: Buffer) => {
      this.handleMessage(data.toString());
    });

    this.ws.on('error', (error: Error) => {
      this.logger.error('WebSocket error:', error);
    });

    this.ws.on('close', () => {
      this.logger.warn('WebSocket closed');
      this.authenticated = false;
      this.reconnect();
    });

    // Heartbeat ping every 20 seconds
    const pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ op: 'ping' }));
      } else {
        clearInterval(pingInterval);
      }
    }, 20000);
  }

  private authenticate() {
    // Bybit v5 private WebSocket authentication
    // Correct signature format: HMAC-SHA256('GET/realtime' + expires)
    const expires = Date.now() + 1000; // 1 second window
    const message = `GET/realtime${expires}`;
    const signature = crypto
      .createHmac('sha256', this.apiSecret)
      .update(message)
      .digest('hex');

    const authMessage = {
      op: 'auth',
      args: [this.apiKey, expires.toString(), signature],
    };

    this.ws?.send(JSON.stringify(authMessage));
    this.logger.log('Sent v5 authentication message with GET/realtime signature');
  }

  private subscribe() {
    if (!this.authenticated) {
      this.logger.warn('Cannot subscribe - not authenticated');
      return;
    }

    const subscribeMessage = {
      op: 'subscribe',
      args: ['execution'],
    };

    this.ws?.send(JSON.stringify(subscribeMessage));
    this.logger.log('Subscribed to execution updates');
  }

  private reconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.logger.error('Max reconnection attempts reached, giving up');
      return;
    }

    // Exponential backoff: 2^n seconds, max 30s
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.logger.log(`Reconnecting in ${delay}ms...`);
    setTimeout(() => this.connect(), delay);
  }

  private handleMessage(message: string) {
    try {
      const data = JSON.parse(message);

      if (data.op === 'auth') {
        if (data.success) {
          this.logger.log('Authentication successful');
          this.authenticated = true;
          this.reconnectAttempts = 0; // Reset on successful connection
          this.subscribe();
        } else {
          this.logger.error('Authentication failed:', data.ret_msg);
        }
      } else if (data.op === 'subscribe' && data.success) {
        this.logger.log('Successfully subscribed to execution updates');
      } else if (data.topic === 'execution') {
        this.handleExecutions(data.data);
      } else if (data.op === 'pong') {
        // Heartbeat response
      } else {
        this.logger.debug('Unhandled message:', data);
      }
    } catch (error) {
      this.logger.error('Failed to parse message:', error);
    }
  }

  private async handleExecutions(executions: any[]) {
    if (!Array.isArray(executions)) {
      executions = [executions];
    }

    for (const execution of executions) {
      try {
        // Deduplicate by execId
        if (this.processedExecIds.has(execution.execId)) {
          this.logger.debug(`Skipping duplicate execution: ${execution.execId}`);
          continue;
        }

        this.logger.log(
          `Execution: ${execution.execId}, Order: ${execution.orderId}, ` +
          `Symbol: ${execution.symbol}, Side: ${execution.side}, ` +
          `Qty: ${execution.execQty}, Price: ${execution.execPrice}`
        );

        // Map venue order ID to internal order ID with user context
        const mapping = await this.mapVenueOrderToInternal(execution.orderId);
        if (!mapping) {
          this.logger.warn(`Could not map venue order ${execution.orderId} to internal order`);
          continue;
        }

        const { orderId: internalOrderId, userId, accountId, symbol } = mapping;

        // Determine if order is fully filled or partially filled
        const isFilled = execution.orderStatus === 'Filled' || 
                        parseFloat(execution.leavesQty) === 0;

        // Emit appropriate Kafka event
        if (isFilled) {
          const event = createOrderEvent<OrderFilledEvent>('ORDER_FILLED', {
            orderId: internalOrderId,
            venueOrderId: execution.orderId,
            userId: userId || 'UNKNOWN',
            accountId: accountId || 'default',
            symbol: symbol || execution.symbol,
            side: execution.side === 'Buy' ? OrderSide.BUY : OrderSide.SELL,
            quantity: execution.execQty,
            price: execution.execPrice,
            fee: execution.execFee,
            feeCurrency: execution.feeRate ? 'USDT' : execution.symbol.replace(/USDT$/, ''),
            venueExecutionId: execution.execId,
            filledAt: parseInt(execution.execTime),
          });

          this.kafkaClient.emit(KAFKA_TOPICS.EXECUTIONS, event);
          this.logger.log(`Emitted ORDER_FILLED event for order ${internalOrderId}`);
        } else {
          const event = createOrderEvent<OrderPartiallyFilledEvent>('ORDER_PARTIALLY_FILLED', {
            orderId: internalOrderId,
            venueOrderId: execution.orderId,
            userId: userId || 'UNKNOWN',
            accountId: accountId || 'default',
            symbol: symbol || execution.symbol,
            side: execution.side === 'Buy' ? OrderSide.BUY : OrderSide.SELL,
            filledQuantity: execution.execQty,
            remainingQuantity: execution.leavesQty,
            price: execution.execPrice,
            fee: execution.execFee,
            feeCurrency: execution.feeRate ? 'USDT' : execution.symbol.replace(/USDT$/, ''),
            venueExecutionId: execution.execId,
            filledAt: parseInt(execution.execTime),
          });

          this.kafkaClient.emit(KAFKA_TOPICS.EXECUTIONS, event);
          this.logger.log(`Emitted ORDER_PARTIALLY_FILLED event for order ${internalOrderId}`);
        }

        // Mark as processed for idempotency
        this.processedExecIds.add(execution.execId);

        // Clean up old execIds (keep last 10000)
        if (this.processedExecIds.size > 10000) {
          const toDelete = Array.from(this.processedExecIds).slice(0, 1000);
          toDelete.forEach(id => this.processedExecIds.delete(id));
        }
      } catch (error) {
        this.logger.error(`Error processing execution ${execution.execId}:`, error);
      }
    }
  }

  private async mapVenueOrderToInternal(venueOrderId: string): Promise<{ orderId: string; userId?: string; accountId?: string; symbol?: string } | null> {
    try {
      // Query Redis for venue order ID to internal order ID mapping
      const data = await this.redis.get(`order:venue:${venueOrderId}`);
      
      if (!data) {
        this.logger.warn(`No mapping found for venue order ${venueOrderId}`);
        return null;
      }

      let mapping;
      try {
        mapping = JSON.parse(data);
      } catch {
        // Fallback for old string format
        mapping = { orderId: data };
      }

      this.logger.debug(`Mapped venue order ${venueOrderId} to internal order ${mapping.orderId}`);
      return mapping;
    } catch (error: any) {
      this.logger.error(`Error mapping venue order ID ${venueOrderId}: ${error.message}`);
      return null;
    }
  }

  async onModuleDestroy() {
    if (this.ws) {
      this.ws.close();
    }
    await this.kafkaClient.close();
    await this.redis.quit();
    this.logger.log('Kafka and Redis connections closed');
  }
}
