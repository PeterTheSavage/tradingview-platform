import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FastifyRequest } from 'fastify';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    try {
      const publicKey = this.configService.get('JWT_PUBLIC_KEY', '');
      const issuer = this.configService.get('JWT_ISSUER', 'trading-platform');
      const audience = this.configService.get('JWT_AUDIENCE', 'trading-platform-api');

      if (!publicKey) {
        throw new UnauthorizedException('JWT configuration missing');
      }

      const payload = jwt.verify(token, publicKey, {
        algorithms: ['RS256'],
        issuer,
        audience,
      });

      // Attach user to request
      (request as any).user = payload;
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }

  private extractTokenFromHeader(request: FastifyRequest): string | undefined {
    const authorization = request.headers.authorization;
    if (!authorization) {
      return undefined;
    }

    const [type, token] = authorization.split(' ');
    return type === 'Bearer' ? token : undefined;
  }
}
