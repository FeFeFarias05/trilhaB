import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { DecisionA } from '../a-client/types';
import { PrismaService } from '../prisma/prisma.service';
import { Roles, CurrentUser } from '../auth/decorators';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { DecideDto, formatError } from './decide.dto';
import { tokenOf, ensureRegion } from '../auth/scope';

@Controller('exceptions/:id/decisions')
export class DecisionsController {
  constructor(
    private readonly a: AClient,
    private readonly prisma: PrismaService,
  ) {}

  private async withEmails(decisions: DecisionA[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(decisions.map((d) => d.decider))] } },
      select: { id: true, email: true },
    });
    const emails = new Map(users.map((u) => [u.id, u.email]));
    return decisions.map((d) => ({
      ...d,
      decider: emails.get(d.decider) ?? null,
    }));
  }

  @Post()
  @Roles('AUDITOR')
  async decide(
    @Param('id', ParseIntPipe) id: number,
    @Body() request: DecideDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ) {
    const error = formatError(request);
    if (error) {
      throw new BadRequestException(error);
    }
    const result = ensureRegion(user, [
      await this.a.decide(tokenOf(authorization), id, request),
    ])[0];
    const [decision] = await this.withEmails([result.decision]);
    return { ...result, decision };
  }

  @Get()
  @Roles('AUDITOR', 'MANAGER')
  async history(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ) {
    const history = ensureRegion(user, [
      await this.a.history(tokenOf(authorization), id),
    ])[0];
    return { ...history, decisions: await this.withEmails(history.decisions) };
  }
}
