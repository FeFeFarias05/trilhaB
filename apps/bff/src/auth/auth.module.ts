import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { EnvVars } from '../config/env.validation';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  AUDIENCIA_A,
  AUDIENCIA_BFF,
  DURACAO_MAXIMA_TOKEN,
  EMISSOR_TOKEN,
} from './constantes-token';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PapelGuard } from './papel.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          issuer: EMISSOR_TOKEN,
          audience: [AUDIENCIA_BFF, AUDIENCIA_A],
          expiresIn: config.get('JWT_EXPIRES_IN', { infer: true }),
        },
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: EMISSOR_TOKEN,
          audience: AUDIENCIA_BFF,
          maxAge: DURACAO_MAXIMA_TOKEN,
        },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PapelGuard },
  ],
})
export class AuthModule {}
