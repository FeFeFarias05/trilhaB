import {
  BadGatewayException,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AClient, UNAVAILABLE_MESSAGE } from '../a-client/a-client';
import { WorkspaceA } from '../a-client/types';
import { Roles, CurrentUser } from '../auth/decorators';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { DRAFT_INTERRUPTED } from './draft';
import { PerUserLimitGuard } from '../ai/per-user-limit.guard';
import { DraftService } from './draft.service';
import { streamResponse } from '../ai/stream-response';
import { tokenOf } from '../auth/scope';

@Controller('exceptions/:id')
@Roles('AUDITOR', 'MANAGER')
export class WorkspaceController {
  constructor(
    private readonly a: AClient,
    private readonly draftService: DraftService,
  ) {}

  private async lookup(
    id: number,
    user: AuthenticatedUser,
    authorization: string,
  ): Promise<WorkspaceA> {
    const workspace = await this.a.workspace(tokenOf(authorization), id);
    if (
      user.role === 'AUDITOR' &&
      workspace.exception.regionCode !== user.region
    ) {
      throw new BadGatewayException(UNAVAILABLE_MESSAGE);
    }
    return workspace;
  }

  @Get('workspace')
  workspace(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<WorkspaceA> {
    return this.lookup(id, user, authorization);
  }

  @Get('draft')
  @UseGuards(PerUserLimitGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async draft(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
    @Res() res: Response,
  ): Promise<void> {
    const workspace = await this.lookup(id, user, authorization);
    await streamResponse(
      res,
      (signal) => this.draftService.generate(workspace, signal),
      'minuta indisponível',
      DRAFT_INTERRUPTED,
    );
  }
}
