import { Controller, Post, Body, Res, UnauthorizedException, Logger } from '@nestjs/common';
import { Response } from 'express';
import prisma from '@trading-platform/database';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

class LoginDto {
  email: string;
  password: string;
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    this.logger.log(`Login attempt for email: ${dto.email}`);

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check user status
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate JWT access token
    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      {
        expiresIn: '15m', // Short-lived access token
      },
    );

    // Generate refresh token
    const refreshTokenValue = uuidv4();
    const refreshTokenExpiry = new Date();
    refreshTokenExpiry.setDate(refreshTokenExpiry.getDate() + 7); // 7 days

    // Store refresh token in database
    await prisma.refreshToken.create({
      data: {
        token: refreshTokenValue,
        userId: user.id,
        expiresAt: refreshTokenExpiry,
      },
    });

    // Set HTTP-only cookie for refresh token
    response.cookie('refresh_token', refreshTokenValue, {
      httpOnly: true,
      secure: this.configService.get('NODE_ENV') === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
      path: '/api/v1/auth',
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        username: user.username,
      },
    };
  }

  @Post('refresh')
  async refresh(@Body('refreshToken') refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token required');
    }

    // Find refresh token
    const token = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!token) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Check if expired
    if (token.expiresAt < new Date() || token.revoked) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    // Generate new access token
    const accessToken = this.jwtService.sign(
      {
        sub: token.user.id,
        email: token.user.email,
        role: token.user.role,
      },
      {
        expiresIn: '15m',
      },
    );

    return { accessToken };
  }

  @Post('logout')
  async logout(@Body('refreshToken') refreshToken: string, @Res({ passthrough: true }) response: Response) {
    if (refreshToken) {
      // Revoke refresh token
      await prisma.refreshToken.updateMany({
        where: { token: refreshToken },
        data: { revoked: true },
      });
    }

    // Clear cookie
    response.clearCookie('refresh_token', { path: '/api/v1/auth' });

    return { message: 'Logged out successfully' };
  }

  async onModuleDestroy() {
    await prisma.$disconnect();
  }
}
