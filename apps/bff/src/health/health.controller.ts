import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { UpstreamService } from './upstream.service';

@Controller('health')
export class HealthController {
  constructor(private readonly upstream: UpstreamService) {}

  @Get()
  async check(): Promise<{ status: 'ok' }> {
    const reachable = await this.upstream.isReachable().catch(() => false);
    if (!reachable) {
      throw new ServiceUnavailableException('upstream unavailable');
    }
    return { status: 'ok' };
  }
}
