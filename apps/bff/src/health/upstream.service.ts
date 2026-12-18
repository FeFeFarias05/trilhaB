import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';

const TIMEOUT_MS = 2000;

@Injectable()
export class UpstreamService {
  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  async isReachable(): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.config.get('A_API_URL', { infer: true })}/health`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      );
      await response.body?.cancel();
      return response.status === 200;
    } catch {
      return false;
    }
  }
}
