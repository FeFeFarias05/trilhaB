import { ServiceUnavailableException } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { PrismaClient } from '@prisma/client';

const SWEEP_INTERVAL_MS = 60000;

export class PostgresThrottlerStorage implements ThrottlerStorage {
  private lastSweep = 0;
  private longestTtl = 0;

  constructor(private readonly prisma: PrismaClient) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
  ): ReturnType<ThrottlerStorage['increment']> {
    const now = Date.now();
    const windowStart = Math.floor(now / ttl) * ttl;
    const timeToExpire = Math.ceil((windowStart + ttl - now) / 1000);
    let hits: number;
    try {
      const rows = await this.prisma.$queryRaw<{ hits: number }[]>`
        INSERT INTO "bff"."rate_limit" ("key", "window_start", "hits")
        VALUES (${key}, ${new Date(windowStart)}, 1)
        ON CONFLICT ("key", "window_start")
        DO UPDATE SET "hits" = "rate_limit"."hits" + 1
        RETURNING "hits"`;
      hits = rows[0].hits;
    } catch {
      throw new ServiceUnavailableException(
        'Limite de uso indisponível no momento. Tente novamente.',
      );
    }
    this.sweep(now, ttl);
    const isBlocked = hits > limit;
    return {
      totalHits: hits,
      timeToExpire,
      isBlocked,
      timeToBlockExpire: isBlocked ? timeToExpire : 0,
    };
  }

  private sweep(now: number, ttl: number): void {
    this.longestTtl = Math.max(this.longestTtl, ttl);
    if (now - this.lastSweep < SWEEP_INTERVAL_MS) return;
    this.lastSweep = now;
    void this.prisma.$executeRaw`
      DELETE FROM "bff"."rate_limit"
      WHERE "window_start" < ${new Date(now - this.longestTtl)}`.catch(
      () => undefined,
    );
  }
}
