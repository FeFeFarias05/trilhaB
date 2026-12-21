import { BadGatewayException } from '@nestjs/common';
import { UNAVAILABLE_MESSAGE } from '../a-client/a-client';
import type { AuthenticatedUser } from './authenticated-user';

export const tokenOf = (authorization: string): string =>
  authorization.split(' ')[1];

export function ensureRegion<T extends { regionCode: string }>(
  user: AuthenticatedUser,
  items: T[],
): T[] {
  if (
    user.role === 'AUDITOR' &&
    items.some((item) => item.regionCode !== user.region)
  ) {
    throw new BadGatewayException(UNAVAILABLE_MESSAGE);
  }
  return items;
}
