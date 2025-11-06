import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, Logger, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

// Decorator to specify required scopes for an endpoint
export const RequireScopes = (...scopes: string[]) => SetMetadata('scopes', scopes);

@Injectable()
export class OAuth2Guard implements CanActivate {
  private readonly logger = new Logger(OAuth2Guard.name);
  private redis: Redis;

  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Extract Bearer token from Authorization header
    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization header');
    }

    const token = authHeader.substring(7);
    
    // Validate token in Redis
    const tokenData = await this.redis.get(`oauth:token:${token}`);
    if (!tokenData) {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    try {
      const payload = JSON.parse(tokenData);
      
      // Check if token is expired
      if (payload.expiresAt && Date.now() > payload.expiresAt) {
        await this.redis.del(`oauth:token:${token}`);
        throw new UnauthorizedException('Access token expired');
      }

      // Attach user info to request
      request.user = {
        userId: payload.userId,
        scope: payload.scope,
        accountId: payload.accountId || payload.userId,
      };

      // Validate scopes if required by endpoint
      const requiredScopes = this.reflector.get<string[]>('scopes', context.getHandler());
      if (requiredScopes && requiredScopes.length > 0) {
        const userScopes = payload.scope ? payload.scope.split(' ') : [];
        const hasRequiredScopes = requiredScopes.every(scope => userScopes.includes(scope));
        
        if (!hasRequiredScopes) {
          throw new UnauthorizedException(
            `Insufficient permissions. Required scopes: ${requiredScopes.join(', ')}`
          );
        }
      }

      this.logger.debug(`Authenticated user: ${payload.userId} with scopes: ${payload.scope}`);
      return true;
    } catch (error) {
      this.logger.error(`Token validation error: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid token format');
    }
  }
}
