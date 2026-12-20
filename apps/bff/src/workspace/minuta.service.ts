import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout as esperar } from 'node:timers/promises';
import { WorkspaceA } from '../a-client/tipos';
import { EnvVars } from '../config/env.validation';
import { streamGemini } from './gemini';
import {
  AVISO_RASCUNHO,
  fatosDe,
  MINUTA_INTERROMPIDA,
  minutaMock,
  pedacos,
  promptDe,
  SISTEMA,
} from './minuta';

export class MinutaIndisponivel extends Error {}

export const LATENCIA_MOCK_MS = 5500;
const PEDACOS_MOCK = 22;

@Injectable()
export class MinutaService {
  private readonly logger = new Logger(MinutaService.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  async *gerar(
    workspace: WorkspaceA,
    sinal: AbortSignal,
  ): AsyncGenerator<string> {
    const fatos = fatosDe(workspace);
    if (this.config.get('GEMINI_MODE', { infer: true }) !== 'real') {
      yield AVISO_RASCUNHO;
      yield* this.mock(minutaMock(fatos), sinal);
      return;
    }
    const gemini = streamGemini(
      this.config.get('GEMINI_API_KEY', { infer: true }) ?? '',
      this.config.get('GEMINI_MODEL', { infer: true }),
      SISTEMA,
      promptDe(fatos),
      sinal,
    );
    let primeiro: IteratorResult<string>;
    try {
      primeiro = await gemini.next();
    } catch (erro) {
      this.registrar(erro);
      throw new MinutaIndisponivel();
    }
    if (primeiro.done) {
      this.logger.warn('gemini sem texto');
      throw new MinutaIndisponivel();
    }
    yield AVISO_RASCUNHO;
    yield primeiro.value;
    try {
      for await (const texto of gemini) yield texto;
    } catch (erro) {
      if (sinal.aborted) return;
      this.registrar(erro);
      yield MINUTA_INTERROMPIDA;
    }
  }

  private registrar(erro: unknown): void {
    this.logger.warn(
      erro instanceof Error && erro.message.startsWith('gemini ')
        ? erro.message
        : erro instanceof Error
          ? erro.name
          : 'falha no gemini',
    );
  }

  private async *mock(
    texto: string,
    sinal: AbortSignal,
  ): AsyncGenerator<string> {
    const partes = pedacos(texto, PEDACOS_MOCK);
    const intervalo = LATENCIA_MOCK_MS / partes.length;
    for (const parte of partes) {
      await esperar(intervalo, undefined, { signal: sinal });
      yield parte;
    }
  }
}
