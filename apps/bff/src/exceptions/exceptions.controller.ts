import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Query,
} from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { ExceptionA, FiltersA, PendingItemA } from '../a-client/types';
import { CurrentUser } from '../auth/decorators';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { FiltersDto } from './filters.dto';
import { tokenOf, ensureRegion } from '../auth/scope';

function filtersForA(
  user: AuthenticatedUser,
  { contractCode, regionCode }: FiltersDto,
): FiltersA {
  if (user.role === 'AUDITOR') {
    if (regionCode !== undefined) {
      throw new BadRequestException('regionCode não é aceito para auditor');
    }
    return { contractCode };
  }
  return { contractCode, regionCode };
}

@Controller()
export class ExceptionsController {
  constructor(private readonly a: AClient) {}

  @Get('exceptions')
  async exceptions(
    @Query() filters: FiltersDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<ExceptionA[]> {
    const target = filtersForA(user, filters);
    return ensureRegion(
      user,
      await this.a.listExceptions(tokenOf(authorization), target),
    );
  }

  @Get('pending-items')
  async pendingItems(
    @Query() filters: FiltersDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<PendingItemA[]> {
    const target = filtersForA(user, filters);
    return ensureRegion(
      user,
      await this.a.listPendingItems(tokenOf(authorization), target),
    );
  }
}
