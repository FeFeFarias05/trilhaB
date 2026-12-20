import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContextoA } from '../a-client/tipos';
import { EnvVars } from '../config/env.validation';
import { fluxoDaIa } from '../ia/fluxo-da-ia';
import {
  AVISO_ASSISTENTE,
  promptDaPergunta,
  RESPOSTA_INTERROMPIDA,
  respostaMock,
  SISTEMA_ASSISTENTE,
} from './pergunta';

@Injectable()
export class AssistenteService {
  private readonly logger = new Logger(AssistenteService.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  responder(
    contexto: ContextoA,
    pergunta: string,
    sinal: AbortSignal,
  ): AsyncGenerator<string> {
    return fluxoDaIa({
      modo: this.config.get('GEMINI_MODE', { infer: true }),
      chave: this.config.get('GEMINI_API_KEY', { infer: true }) ?? '',
      modelo: this.config.get('GEMINI_MODEL', { infer: true }),
      sistema: SISTEMA_ASSISTENTE,
      prompt: promptDaPergunta(contexto, pergunta),
      aviso: AVISO_ASSISTENTE,
      interrompida: RESPOSTA_INTERROMPIDA,
      mock: () => respostaMock(contexto),
      sinal,
      logger: this.logger,
    });
  }
}
