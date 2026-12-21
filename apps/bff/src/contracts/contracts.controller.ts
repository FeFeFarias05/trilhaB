import { Controller, Get, Headers, Param } from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { Roles, CurrentUser } from '../auth/decorators';
import { ensureRegion, tokenOf } from '../auth/scope';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { ContractParamDto } from './contract-param.dto';
import { Timeline, timelineOf } from './timeline';

@Controller('contracts/:id')
export class ContractsController {
  constructor(private readonly a: AClient) {}

  @Get('timeline')
  @Roles('AUDITOR', 'MANAGER')
  async timeline(
    @Param() { id }: ContractParamDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<Timeline> {
    const context = await this.a.contractContext(tokenOf(authorization), id);
    ensureRegion(user, [context.contract]);
    return timelineOf(context);
  }
}
