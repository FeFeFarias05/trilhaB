import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { ExcecaoA, FiltrosA, PendenciaA } from './tipos';

const TIMEOUT_MS = 5000;

export const MENSAGEM_INDISPONIVEL = 'serviço de auditoria indisponível';

@Injectable()
export class AClient {
  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  listarExcecoes(
    authorization: string,
    filtros: FiltrosA,
  ): Promise<ExcecaoA[]> {
    return this.obter<ExcecaoA>('excecoes', authorization, filtros);
  }

  listarPendencias(
    authorization: string,
    filtros: FiltrosA,
  ): Promise<PendenciaA[]> {
    return this.obter<PendenciaA>('pendencias', authorization, filtros);
  }

  private async obter<T>(
    caminho: string,
    authorization: string,
    filtros: FiltrosA,
  ): Promise<T[]> {
    const url = new URL(
      `${this.config.get('A_API_URL', { infer: true }).replace(/\/+$/, '')}/${caminho}`,
    );
    for (const [chave, valor] of Object.entries<string | undefined>({
      ...filtros,
    })) {
      if (valor !== undefined) {
        url.searchParams.set(chave, valor);
      }
    }
    try {
      const resposta = await fetch(url, {
        headers: { authorization, accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!resposta.ok) {
        await resposta.body?.cancel();
        throw new Error();
      }
      const corpo = (await resposta.json()) as unknown;
      if (!Array.isArray(corpo)) {
        throw new Error();
      }
      return corpo as T[];
    } catch {
      throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
    }
  }
}
