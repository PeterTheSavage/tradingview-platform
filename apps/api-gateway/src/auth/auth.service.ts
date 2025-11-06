import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserPayload } from '@trading-platform/shared-types';

@Injectable()
export class AuthService {
  constructor(private jwtService: JwtService) {}

  async generateAccessToken(payload: UserPayload): Promise<string> {
    return this.jwtService.sign(payload);
  }

  async generateRefreshToken(payload: UserPayload): Promise<string> {
    return this.jwtService.sign(payload, {
      expiresIn: process.env.JWT_REFRESH_TOKEN_EXPIRY || '7d',
    });
  }

  async verifyToken(token: string): Promise<UserPayload> {
    return this.jwtService.verify(token);
  }
}
