import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthenticatedUser } from '../auth/authenticated-user';

@Injectable()
export class PerUserLimitGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const user = req.user as AuthenticatedUser | undefined;
    return Promise.resolve(`ai:${user?.sub ?? String(req.ip)}`);
  }
}
