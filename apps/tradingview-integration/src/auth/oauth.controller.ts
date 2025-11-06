import { Controller, Get, Post, Query, Body, Res, HttpException, HttpStatus, Logger, UseGuards, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FastifyReply, FastifyRequest } from 'fastify';
import Redis from 'ioredis';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('oauth')
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);
  private redis: Redis;
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl);

    this.clientId = this.configService.get('TRADINGVIEW_OAUTH_CLIENT_ID', '');
    this.clientSecret = this.configService.get('TRADINGVIEW_OAUTH_CLIENT_SECRET', '');
    this.redirectUri = this.configService.get('TRADINGVIEW_OAUTH_REDIRECT_URI', '');

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  @Get('authorize')
  @UseGuards(JwtAuthGuard)
  async authorize(
    @Query('client_id') clientId: string,
    @Query('redirect_uri') redirectUri: string,
    @Query('scope') scope: string,
    @Query('state') state: string,
    @Query('response_type') responseType: string,
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    this.logger.log(`Authorization request from client_id: ${clientId}`);

    // Validate client_id
    if (clientId !== this.clientId) {
      throw new HttpException('Invalid client_id', HttpStatus.BAD_REQUEST);
    }

    // Validate redirect_uri
    if (redirectUri !== this.redirectUri) {
      throw new HttpException('Invalid redirect_uri', HttpStatus.BAD_REQUEST);
    }

    // Validate response_type
    if (responseType !== 'code') {
      throw new HttpException('Unsupported response_type', HttpStatus.BAD_REQUEST);
    }

    // Validate scope (optional - can be empty or contain specific scopes)
    const validScopes = ['read_account', 'place_orders', 'modify_orders', 'cancel_orders'];
    const requestedScopes = scope ? scope.split(' ') : [];
    const invalidScopes = requestedScopes.filter(s => !validScopes.includes(s));
    
    if (invalidScopes.length > 0) {
      this.logger.warn(`Invalid scopes requested: ${invalidScopes.join(', ')}`);
    }

    // Extract authenticated user from JWT
    const user = (req as any).user;
    if (!user || !user.sub) {
      throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
    }

    // Generate authorization code (short-lived)
    const authCode = crypto.randomBytes(32).toString('hex');
    
    // Store authorization code in Redis with payload
    const codePayload = {
      clientId,
      redirectUri,
      scope: requestedScopes.join(' '),
      createdAt: Date.now(),
      userId: user.sub, // Real user ID from JWT
      accountId: user.accountId || 'default',
    };

    await this.redis.setex(
      `oauth:code:${authCode}`,
      120, // 2 minutes TTL
      JSON.stringify(codePayload)
    );

    this.logger.log(`Authorization code issued: ${authCode.substring(0, 10)}...`);

    // Redirect with authorization code and state
    const redirectUrl = new URL(redirectUri);
    redirectUrl.searchParams.set('code', authCode);
    if (state) {
      redirectUrl.searchParams.set('state', state);
    }

    return res.redirect(redirectUrl.toString());
  }

  @Post('token')
  async token(
    @Body('grant_type') grantType: string,
    @Body('code') code: string,
    @Body('refresh_token') refreshToken: string,
    @Body('client_id') clientId: string,
    @Body('client_secret') clientSecret: string,
    @Body('redirect_uri') redirectUri: string,
  ) {
    this.logger.log(`Token request with grant_type: ${grantType}`);

    // Validate client credentials
    if (clientId !== this.clientId || clientSecret !== this.clientSecret) {
      throw new HttpException(
        { error: 'invalid_client', error_description: 'Invalid client credentials' },
        HttpStatus.UNAUTHORIZED
      );
    }

    if (grantType === 'authorization_code') {
      return await this.handleAuthorizationCodeGrant(code, redirectUri);
    } else if (grantType === 'refresh_token') {
      return await this.handleRefreshTokenGrant(refreshToken);
    } else {
      throw new HttpException(
        { error: 'unsupported_grant_type', error_description: 'Only authorization_code and refresh_token are supported' },
        HttpStatus.BAD_REQUEST
      );
    }
  }

  private async handleAuthorizationCodeGrant(code: string, redirectUri: string) {
    if (!code) {
      throw new HttpException(
        { error: 'invalid_request', error_description: 'Missing authorization code' },
        HttpStatus.BAD_REQUEST
      );
    }

    // Retrieve and validate authorization code
    const codeKey = `oauth:code:${code}`;
    const codeData = await this.redis.get(codeKey);

    if (!codeData) {
      throw new HttpException(
        { error: 'invalid_grant', error_description: 'Invalid or expired authorization code' },
        HttpStatus.BAD_REQUEST
      );
    }

    const codePayload = JSON.parse(codeData);

    // Validate redirect_uri matches
    if (redirectUri !== codePayload.redirectUri) {
      throw new HttpException(
        { error: 'invalid_grant', error_description: 'Redirect URI mismatch' },
        HttpStatus.BAD_REQUEST
      );
    }

    // Delete authorization code (one-time use)
    await this.redis.del(codeKey);

    // Generate access token and refresh token
    const accessToken = crypto.randomBytes(32).toString('hex');
    const newRefreshToken = crypto.randomBytes(32).toString('hex');

    const tokenPayload = {
      userId: codePayload.userId,
      scope: codePayload.scope,
      clientId: codePayload.clientId,
      createdAt: Date.now(),
    };

    // Store access token (1 hour TTL)
    await this.redis.setex(
      `oauth:token:${accessToken}`,
      3600,
      JSON.stringify(tokenPayload)
    );

    // Store refresh token (30 days TTL)
    await this.redis.setex(
      `oauth:refresh:${newRefreshToken}`,
      2592000,
      JSON.stringify(tokenPayload)
    );

    this.logger.log(`Access token issued for user: ${codePayload.userId}`);

    // Return OAuth2-compliant response
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: newRefreshToken,
      scope: codePayload.scope,
    };
  }

  private async handleRefreshTokenGrant(refreshToken: string) {
    if (!refreshToken) {
      throw new HttpException(
        { error: 'invalid_request', error_description: 'Missing refresh token' },
        HttpStatus.BAD_REQUEST
      );
    }

    // Retrieve and validate refresh token
    const refreshKey = `oauth:refresh:${refreshToken}`;
    const refreshData = await this.redis.get(refreshKey);

    if (!refreshData) {
      throw new HttpException(
        { error: 'invalid_grant', error_description: 'Invalid or expired refresh token' },
        HttpStatus.BAD_REQUEST
      );
    }

    const tokenPayload = JSON.parse(refreshData);

    // Generate new access token
    const newAccessToken = crypto.randomBytes(32).toString('hex');

    // Store new access token (1 hour TTL)
    await this.redis.setex(
      `oauth:token:${newAccessToken}`,
      3600,
      JSON.stringify(tokenPayload)
    );

    this.logger.log(`Access token refreshed for user: ${tokenPayload.userId}`);

    // Return new access token (refresh token remains valid)
    return {
      access_token: newAccessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      scope: tokenPayload.scope,
    };
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
