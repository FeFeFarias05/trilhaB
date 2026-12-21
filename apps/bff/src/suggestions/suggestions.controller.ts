import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { SuggestionA } from '../a-client/types';
import { PrismaService } from '../prisma/prisma.service';
import { Roles, CurrentUser } from '../auth/decorators';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import {
  DecideSuggestionDto,
  decisionError,
  ListSuggestionsDto,
} from './decide-suggestion.dto';
import { tokenOf, ensureRegion } from '../auth/scope';

const SYSTEM_DECIDERS = new Set(['sistema', 'seed']);

const deciderName = (emails: Map<string, string>, id: string): string | null =>
  emails.get(id) ?? (SYSTEM_DECIDERS.has(id) ? id : null);

@Controller()
export class SuggestionsController {
  constructor(
    private readonly a: AClient,
    private readonly prisma: PrismaService,
  ) {}

  private async emails(ids: (string | null)[]): Promise<Map<string, string>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids.filter((i) => i !== null))] } },
      select: { id: true, email: true },
    });
    return new Map(users.map((u) => [u.id, u.email]));
  }

  private async withEmails(suggestions: SuggestionA[]): Promise<SuggestionA[]> {
    const emails = await this.emails(suggestions.map((s) => s.decidedBy));
    return suggestions.map((s) => ({
      ...s,
      decidedBy: s.decidedBy ? deciderName(emails, s.decidedBy) : null,
    }));
  }

  @Get('suggestions')
  @Roles('AUDITOR', 'MANAGER')
  async list(
    @Query() { state }: ListSuggestionsDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<SuggestionA[]> {
    return this.withEmails(
      ensureRegion(
        user,
        await this.a.listSuggestions(tokenOf(authorization), state),
      ),
    );
  }

  @Get('suggestions/:id/decisions')
  @Roles('AUDITOR', 'MANAGER')
  async history(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ) {
    const [history] = ensureRegion(user, [
      await this.a.suggestionHistory(tokenOf(authorization), id),
    ]);
    const emails = await this.emails(history.decisions.map((d) => d.decider));
    return {
      ...history,
      decisions: history.decisions.map((d) => ({
        ...d,
        decider: deciderName(emails, d.decider),
      })),
    };
  }

  @Post('suggestions/:id/decision')
  @Roles('AUDITOR')
  async decide(
    @Param('id', ParseIntPipe) id: number,
    @Body() request: DecideSuggestionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<SuggestionA> {
    const error = decisionError(request);
    if (error) throw new BadRequestException(error);
    const [decided] = await this.withEmails(
      ensureRegion(user, [
        await this.a.decideSuggestion(tokenOf(authorization), id, request),
      ]),
    );
    return decided;
  }
}
