import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { ExcecaoA, FiltrosA, PendenciaA } from './tipos';

const TIMEOUT_MS = 5000;

type Campos = Record<string, 'string' | 'number'>;

const CAMPOS_EXCECAO: Campos = {
  id: 'number',
  cdContrato: 'string',
  idMovimento: 'number',
  codigo: 'string',
  cdRegional: 'string',
};

const CAMPOS_PENDENCIA: Campos = {
  id: 'number',
  cdContrato: 'string',
  idMovimento: 'number',
  nrDocMiro: 'string',
  motivo: 'string',
  cdRegional: 'string',
};

const formaValida = (item: unknown, campos: Campos): boolean =>
  typeof item === 'object' &&
  item !== null &&
  Object.entries(campos).every(
    ([campo, tipo]) => typeof (item as Record<string, unknown>)[campo] === tipo,
  );

export const MENSAGEM_INDISPONIVEL = 'serviço de auditoria indisponível';

@Injectable()
export class AClient {
  private readonly logger = new Logger(AClient.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  listarExcecoes(token: string, filtros: FiltrosA): Promise<ExcecaoA[]> {
    return this.obter<ExcecaoA>('excecoes', token, filtros, CAMPOS_EXCECAO);
  }

  listarPendencias(token: string, filtros: FiltrosA): Promise<PendenciaA[]> {
    return this.obter<PendenciaA>(
      'pendencias',
      token,
      filtros,
      CAMPOS_PENDENCIA,
    );
  }

  private async obter<T>(
    caminho: string,
    token: string,
    filtros: FiltrosA,
    campos: Campos,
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
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!resposta.ok) {
        this.logger.warn(`${caminho} respondeu ${resposta.status}`);
        await resposta.body?.cancel();
        throw new Error();
      }
      const corpo = (await resposta.json()) as unknown;
      if (
        !Array.isArray(corpo) ||
        !corpo.every((item) => formaValida(item, campos))
      ) {
        throw new Error();
      }
      return corpo as T[];
    } catch {
      throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
    }
  }
}
