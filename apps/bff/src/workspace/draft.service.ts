import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WorkspaceA } from '../a-client/types';
import { EnvVars } from '../config/env.validation';
import { aiFlow } from '../ai/ai-flow';
import {
  DRAFT_NOTICE,
  factsOf,
  DRAFT_INTERRUPTED,
  mockDraft,
  promptOf,
  SYSTEM_PROMPT,
} from './draft';

@Injectable()
export class DraftService {
  private readonly logger = new Logger(DraftService.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  generate(workspace: WorkspaceA, signal: AbortSignal): AsyncGenerator<string> {
    const facts = factsOf(workspace);
    return aiFlow({
      mode: this.config.get('GEMINI_MODE', { infer: true }),
      key: this.config.get('GEMINI_API_KEY', { infer: true }) ?? '',
      model: this.config.get('GEMINI_MODEL', { infer: true }),
      system: SYSTEM_PROMPT,
      prompt: promptOf(facts),
      notice: DRAFT_NOTICE,
      interrupted: DRAFT_INTERRUPTED,
      mock: () => mockDraft(facts),
      signal,
      logger: this.logger,
    });
  }
}
