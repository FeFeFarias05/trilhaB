import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AClient } from '../a-client/a-client';
import { Roles, CurrentUser } from '../auth/decorators';
import { ensureRegion, tokenOf } from '../auth/scope';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { PerUserLimitGuard } from '../ai/per-user-limit.guard';
import { streamResponse } from '../ai/stream-response';
import { AssistantService } from './assistant.service';
import { ANSWER_INTERRUPTED } from './question';
import { ContractParamDto } from '../contracts/contract-param.dto';
import { QUESTION_MAX, QUESTION_MIN, QuestionDto } from './question.dto';

@Controller('contracts/:id')
export class AssistantController {
  private readonly logger = new Logger(AssistantController.name);

  constructor(
    private readonly a: AClient,
    private readonly assistant: AssistantService,
  ) {}

  @Post('ask')
  @HttpCode(200)
  @Roles('AUDITOR', 'MANAGER')
  @UseGuards(PerUserLimitGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async ask(
    @Param() { id }: ContractParamDto,
    @Body() { question }: QuestionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
    @Res() res: Response,
  ): Promise<void> {
    const trimmed = question.trim();
    if (trimmed.length < QUESTION_MIN || trimmed.length > QUESTION_MAX) {
      throw new BadRequestException(
        `a pergunta deve ter de ${QUESTION_MIN} a ${QUESTION_MAX} caracteres`,
      );
    }
    const start = Date.now();
    let result: 'ok' | 'error' | 'cancelled' = 'error';
    try {
      const context = await this.a.contractContext(tokenOf(authorization), id);
      ensureRegion(user, [context.contract]);
      result = await streamResponse(
        res,
        (signal) => this.assistant.answer(context, trimmed, signal),
        'assistente indisponível',
        ANSWER_INTERRUPTED,
      );
    } finally {
      this.logger.log(
        JSON.stringify({
          event: 'assistant_question',
          user: user.sub,
          role: user.role,
          contract: id,
          result,
          durationMs: Date.now() - start,
        }),
      );
    }
  }
}
