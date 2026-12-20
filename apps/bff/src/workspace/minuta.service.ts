import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WorkspaceA } from '../a-client/tipos';
import { EnvVars } from '../config/env.validation';
import { fluxoDaIa } from '../ia/fluxo-da-ia';
import {
  AVISO_RASCUNHO,
  fatosDe,
  MINUTA_INTERROMPIDA,
  minutaMock,
  promptDe,
  SISTEMA,
} from './minuta';

@Injectable()
export class MinutaService {
  private readonly logger = new Logger(MinutaService.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  gerar(workspace: WorkspaceA, sinal: AbortSignal): AsyncGenerator<string> {
    const fatos = fatosDe(workspace);
    return fluxoDaIa({
      modo: this.config.get('GEMINI_MODE', { infer: true }),
      chave: this.config.get('GEMINI_API_KEY', { infer: true }) ?? '',
      modelo: this.config.get('GEMINI_MODEL', { infer: true }),
      sistema: SISTEMA,
      prompt: promptDe(fatos),
      aviso: AVISO_RASCUNHO,
      interrompida: MINUTA_INTERROMPIDA,
      mock: () => minutaMock(fatos),
      sinal,
      logger: this.logger,
    });
  }
}
