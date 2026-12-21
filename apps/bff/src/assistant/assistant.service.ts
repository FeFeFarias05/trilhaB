import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContextA } from '../a-client/types';
import { EnvVars } from '../config/env.validation';
import { aiFlow } from '../ai/ai-flow';
import {
  ASSISTANT_NOTICE,
  questionPrompt,
  ANSWER_INTERRUPTED,
  mockAnswer,
  ASSISTANT_SYSTEM_PROMPT,
} from './question';

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  answer(
    context: ContextA,
    question: string,
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    return aiFlow({
      mode: this.config.get('GEMINI_MODE', { infer: true }),
      key: this.config.get('GEMINI_API_KEY', { infer: true }) ?? '',
      model: this.config.get('GEMINI_MODEL', { infer: true }),
      system: ASSISTANT_SYSTEM_PROMPT,
      prompt: questionPrompt(context, question),
      notice: ASSISTANT_NOTICE,
      interrupted: ANSWER_INTERRUPTED,
      mock: () => mockAnswer(context),
      signal,
      logger: this.logger,
    });
  }
}
