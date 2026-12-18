import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation';
import { HealthController } from './health/health.controller';
import { UpstreamService } from './health/upstream.service';

@Module({
  imports: [ConfigModule.forRoot({ validate: validateEnv, isGlobal: true })],
  controllers: [HealthController],
  providers: [UpstreamService],
})
export class AppModule {}
