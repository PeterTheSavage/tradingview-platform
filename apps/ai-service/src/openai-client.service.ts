import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import axios, { AxiosInstance } from 'axios';
import { decryptIfNeeded, scrubSecrets } from '@trading-platform/config';

@Injectable()
export class OpenAIClientService implements OnModuleInit {
  private readonly logger = new Logger(OpenAIClientService.name);
  private client: AxiosInstance;
  private apiUrl: string;
  private apiKey: string;
  private model: string;
  private prisma: PrismaClient;
  private configRefreshInterval: NodeJS.Timeout | null = null;

  constructor(private readonly configService: ConfigService) {
    this.prisma = new PrismaClient();
    
    // Fallback defaults from env
    this.apiUrl = this.configService.get('AI_API_URL', 'https://api.airouter.bandlayer.com/api/v1');
    this.apiKey = this.configService.get('AI_API_KEY', '');
    this.model = this.configService.get('AI_MODEL', 'gpt-4');

    this.initializeClient();
  }

  async onModuleInit() {
    this.logger.log('AI Service: Loading configuration from database...');
    
    try {
      await this.loadConfigFromDB();
      
      // Refresh config every 5 minutes
      this.configRefreshInterval = setInterval(async () => {
        try {
          await this.loadConfigFromDB();
        } catch (error) {
          this.logger.error(`Failed to refresh config: ${(error as Error).message}`);
        }
      }, 5 * 60 * 1000);
      
      this.logger.log('AI Service: Configuration loaded successfully');
    } catch (error) {
      this.logger.warn(`Failed to load config from DB, using env fallbacks: ${(error as Error).message}`);
    }
  }

  private async loadConfigFromDB() {
    const config = await this.prisma.aIConfig.findFirst({
      where: { enabled: true },
      orderBy: { updatedAt: 'desc' },
    });

    if (config) {
      this.apiUrl = config.apiUrl;
      // Decrypt API key if encrypted
      try {
        this.apiKey = decryptIfNeeded(config.apiKey);
      } catch (error) {
        this.logger.error(`Failed to decrypt API key: ${(error as Error).message}`);
        throw new Error('Invalid encrypted API key');
      }
      this.model = config.model;
      
      this.logger.log(`Loaded AI config: ${this.model} at ${this.apiUrl}`);
      
      // Reinitialize client with new config
      this.initializeClient();
    } else {
      this.logger.warn('No AI configuration found in database, using env defaults');
    }
  }

  async reloadConfig() {
    this.logger.log('Manually reloading AI configuration...');
    await this.loadConfigFromDB();
  }

  private initializeClient() {
    this.client = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      timeout: 30000,
    });
  }

  async chatCompletion(messages: Array<{ role: string; content: string }>, options: any = {}): Promise<string> {
    try {
      const response = await this.client.post('/chat/completions', {
        model: this.model,
        messages,
        temperature: options.temperature || 0.7,
        max_tokens: options.maxTokens || 500,
        ...options,
      });

      return response.data.choices[0].message.content;
    } catch (error) {
      // Scrub sensitive data from error logs
      const scrubbedError = scrubSecrets(error);
      this.logger.error('OpenAI API error:', scrubbedError);
      throw error;
    }
  }

  async streamCompletion(messages: Array<{ role: string; content: string }>, callback: (chunk: string) => void): Promise<void> {
    try {
      const response = await this.client.post('/chat/completions', {
        model: this.model,
        messages,
        stream: true,
      }, {
        responseType: 'stream',
      });

      response.data.on('data', (chunk: Buffer) => {
        const lines = chunk.toString().split('\n').filter(line => line.trim() !== '');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') return;
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices[0]?.delta?.content;
              if (content) callback(content);
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      });
    } catch (error) {
      // Scrub sensitive data from error logs
      const scrubbedError = scrubSecrets(error);
      this.logger.error('OpenAI streaming error:', scrubbedError);
      throw error;
    }
  }

  async onModuleDestroy() {
    if (this.configRefreshInterval) {
      clearInterval(this.configRefreshInterval);
    }
    await this.prisma.$disconnect();
  }
}
