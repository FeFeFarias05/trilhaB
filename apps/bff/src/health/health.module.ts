import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { UpstreamService } from './upstream.service';

@Module({
  controllers: [HealthController],
  providers: [UpstreamService],
})
export class HealthModule {}
