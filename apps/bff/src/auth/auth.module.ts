import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { EnvVars } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { PostgresThrottlerStorage } from '../throttler/postgres-throttler-storage';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  A_AUDIENCE,
  BFF_AUDIENCE,
  TOKEN_MAX_AGE,
  TOKEN_ISSUER,
} from './token-constants';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RoleGuard } from './role.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          issuer: TOKEN_ISSUER,
          audience: [BFF_AUDIENCE, A_AUDIENCE],
          expiresIn: config.get('JWT_EXPIRES_IN', { infer: true }),
        },
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: TOKEN_ISSUER,
          audience: BFF_AUDIENCE,
          maxAge: TOKEN_MAX_AGE,
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        throttlers: [{ ttl: 60000, limit: 10 }],
        storage: new PostgresThrottlerStorage(prisma),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
  ],
})
export class AuthModule {}
