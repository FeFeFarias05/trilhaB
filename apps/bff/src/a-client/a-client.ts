import {
  BadGatewayException,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { DecidirDto } from '../decisoes/decidir.dto';
import {
  ContextoA,
  DecisaoA,
  ExcecaoA,
  FalhaExtracaoA,
  FiltrosA,
  HistoricoA,
  PendenciaA,
  ResultadoDecisaoA,
  SugestaoA,
  WorkspaceA,
} from './tipos';
import { DecidirSugestaoDto } from '../sugestoes/decidir-sugestao.dto';

const TIMEOUT_MS = 5000;

type Campos = Record<string, 'string' | 'number' | 'boolean'>;

const STATUS_REPASSADOS = [400, 404, 409];

const CAMPOS_EXCECAO: Campos = {
  id: 'number',
  cdContrato: 'string',
  idMovimento: 'number',
  codigo: 'string',
  cdRegional: 'string',
  obsoleta: 'boolean',
};

const texto = (v: unknown): v is string => typeof v === 'string';
const textoOuNulo = (v: unknown): v is string | null => v === null || texto(v);

function decisaoDe(valor: unknown): DecisaoA | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { acao, motivo, comentario, decisor, dtDecisao } = valor as Record<
    string,
    unknown
  >;
  if (
    !texto(acao) ||
    !textoOuNulo(motivo) ||
    !textoOuNulo(comentario) ||
    !texto(decisor) ||
    !texto(dtDecisao)
  ) {
    return null;
  }
  return { acao, motivo, comentario, decisor, dtDecisao };
}

function cabecalhoDe(
  valor: unknown,
): { id: number; cdRegional: string; status: string } | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { id, cdRegional, status } = valor as Record<string, unknown>;
  if (typeof id !== 'number' || !texto(cdRegional) || !texto(status))
    return null;
  return { id, cdRegional, status };
}

function resultadoDecisaoDe(valor: unknown): ResultadoDecisaoA | null {
  const cabecalho = cabecalhoDe(valor);
  const decisao = decisaoDe((valor as { decisao?: unknown } | null)?.decisao);
  return cabecalho && decisao ? { ...cabecalho, decisao } : null;
}

function historicoDe(valor: unknown): HistoricoA | null {
  const cabecalho = cabecalhoDe(valor);
  const lista = (valor as { decisoes?: unknown } | null)?.decisoes;
  if (!cabecalho || !Array.isArray(lista)) return null;
  const decisoes = lista.map(decisaoDe);
  return decisoes.every((d): d is DecisaoA => d !== null)
    ? { ...cabecalho, decisoes }
    : null;
}

const listaDeObjetos = (v: unknown): v is Record<string, unknown>[] =>
  Array.isArray(v) && v.every((i) => typeof i === 'object' && i !== null);

function contextoDe(valor: unknown): ContextoA | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { contrato, eventos, precos, clausulas, excecoes, truncado } =
    valor as Record<string, unknown>;
  const c = contrato as Record<string, unknown> | null;
  if (
    typeof c !== 'object' ||
    c === null ||
    !texto(c.cdContrato) ||
    !texto(c.cdRegional) ||
    !listaDeObjetos(eventos) ||
    !listaDeObjetos(precos) ||
    !listaDeObjetos(clausulas) ||
    !listaDeObjetos(excecoes) ||
    !Array.isArray(truncado) ||
    !truncado.every(texto)
  ) {
    return null;
  }
  return valor as ContextoA;
}

function workspaceDe(valor: unknown): WorkspaceA | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { excecao, competencia, linhaDoTempo, clausula, semClausula } =
    valor as Record<string, unknown>;
  const clausulaValida =
    clausula === null ||
    (typeof clausula === 'object' &&
      texto((clausula as Record<string, unknown>).tipo) &&
      texto((clausula as Record<string, unknown>).texto) &&
      textoOuNulo((clausula as Record<string, unknown>).nmArquivo));
  if (
    !formaValida(excecao, CAMPOS_EXCECAO) ||
    !textoOuNulo(competencia) ||
    !linhaValida(linhaDoTempo) ||
    !clausulaValida ||
    !textoOuNulo(semClausula)
  ) {
    return null;
  }
  const linha = linhaDoTempo as { eventos: Record<string, unknown>[] };
  return {
    ...(valor as WorkspaceA),
    linhaDoTempo: {
      ...linha,
      eventos: linha.eventos.map((e) =>
        Object.fromEntries(
          Object.entries(e).filter(([campo]) => campo !== 'trechoLiteral'),
        ),
      ),
    },
  };
}

function linhaValida(valor: unknown): boolean {
  if (typeof valor !== 'object' || valor === null) return false;
  const { dtInicio, dtFimOriginal, eventos, precos } = valor as Record<
    string,
    unknown
  >;
  return (
    texto(dtInicio) &&
    texto(dtFimOriginal) &&
    Array.isArray(eventos) &&
    eventos.every((e) => typeof e === 'object' && e !== null) &&
    Array.isArray(precos)
  );
}

function sugestaoDe(valor: unknown): SugestaoA | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const s = valor as Record<string, unknown>;
  const valido =
    typeof s.id === 'number' &&
    texto(s.cdContrato) &&
    texto(s.cdRegional) &&
    texto(s.tipo) &&
    texto(s.status) &&
    textoOuNulo(s.dtInicio) &&
    textoOuNulo(s.dtFim) &&
    textoOuNulo(s.valor) &&
    textoOuNulo(s.trechoLiteral) &&
    textoOuNulo(s.nmArquivo) &&
    textoOuNulo(s.origemExtracao) &&
    textoOuNulo(s.decididoPor) &&
    textoOuNulo(s.dtDecisao) &&
    textoOuNulo(s.motivoRejeicao) &&
    textoOuNulo(s.comentarioDecisao);
  return valido
    ? {
        id: s.id as number,
        cdContrato: s.cdContrato as string,
        cdRegional: s.cdRegional as string,
        tipo: s.tipo as string,
        dtInicio: s.dtInicio as string | null,
        dtFim: s.dtFim as string | null,
        valor: s.valor as string | null,
        trechoLiteral: s.trechoLiteral as string | null,
        nmArquivo: s.nmArquivo as string | null,
        origemExtracao: s.origemExtracao as string | null,
        status: s.status as string,
        decididoPor: s.decididoPor as string | null,
        dtDecisao: s.dtDecisao as string | null,
        motivoRejeicao: s.motivoRejeicao as string | null,
        comentarioDecisao: s.comentarioDecisao as string | null,
      }
    : null;
}

function falhaDe(valor: unknown): FalhaExtracaoA | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const f = valor as Record<string, unknown>;
  return texto(f.idAnexo) &&
    texto(f.cdContrato) &&
    texto(f.cdRegional) &&
    texto(f.nmArquivo) &&
    typeof f.tentativas === 'number'
    ? {
        idAnexo: f.idAnexo,
        cdContrato: f.cdContrato,
        cdRegional: f.cdRegional,
        nmArquivo: f.nmArquivo,
        tentativas: f.tentativas,
      }
    : null;
}

const listaDe =
  <T>(converter: (v: unknown) => T | null) =>
  (valor: unknown): T[] | null => {
    if (!Array.isArray(valor)) return null;
    const itens = valor.map(converter);
    return itens.every((i): i is T => i !== null) ? itens : null;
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
  Object.entries(campos).every(([campo, tipo]) => {
    const valor = (item as Record<string, unknown>)[campo];
    return typeof valor === tipo && valor !== null;
  });

const mensagemDe = (corpo: unknown): string | string[] | null => {
  const mensagem =
    typeof corpo === 'object' && corpo !== null
      ? (corpo as Record<string, unknown>).message
      : undefined;
  if (typeof mensagem === 'string') return mensagem;
  if (Array.isArray(mensagem) && mensagem.every((m) => typeof m === 'string')) {
    return mensagem;
  }
  return null;
};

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

  decidir(
    token: string,
    id: number,
    pedido: DecidirDto,
  ): Promise<ResultadoDecisaoA> {
    return this.enviar<ResultadoDecisaoA>(
      `excecoes/${id}/decisoes`,
      token,
      { method: 'POST', body: JSON.stringify(pedido) },
      resultadoDecisaoDe,
    );
  }

  workspace(token: string, id: number): Promise<WorkspaceA> {
    return this.enviar<WorkspaceA>(
      `excecoes/${id}/workspace`,
      token,
      { method: 'GET' },
      workspaceDe,
    );
  }

  contextoContrato(token: string, cdContrato: string): Promise<ContextoA> {
    return this.enviar(
      `contratos/${encodeURIComponent(cdContrato)}/contexto`,
      token,
      { method: 'GET' },
      contextoDe,
    );
  }

  listarSugestoes(
    token: string,
    situacao: 'PENDENTE' | 'DECIDIDA' = 'PENDENTE',
  ): Promise<SugestaoA[]> {
    return this.enviar(
      `sugestoes?situacao=${situacao}`,
      token,
      { method: 'GET' },
      listaDe(sugestaoDe),
    );
  }

  decidirSugestao(
    token: string,
    id: number,
    pedido: DecidirSugestaoDto,
  ): Promise<SugestaoA> {
    return this.enviar(
      `sugestoes/${id}/decisao`,
      token,
      { method: 'POST', body: JSON.stringify(pedido) },
      sugestaoDe,
    );
  }

  historicoSugestao(token: string, id: number): Promise<HistoricoA> {
    return this.enviar(
      `sugestoes/${id}/decisoes`,
      token,
      { method: 'GET' },
      historicoDe,
    );
  }

  listarFalhasExtracao(token: string): Promise<FalhaExtracaoA[]> {
    return this.enviar(
      'extracao/falhas',
      token,
      { method: 'GET' },
      listaDe(falhaDe),
    );
  }

  tentarExtracaoDeNovo(
    token: string,
    idAnexo: string,
  ): Promise<{ idAnexo: string; status: string }> {
    return this.enviar(
      `extracao/documentos/${encodeURIComponent(idAnexo)}/tentar-de-novo`,
      token,
      { method: 'POST', body: '{}' },
      (v) => {
        const r = v as { idAnexo?: unknown; status?: unknown } | null;
        return texto(r?.idAnexo) && texto(r?.status)
          ? { idAnexo: r.idAnexo, status: r.status }
          : null;
      },
    );
  }

  historico(token: string, id: number): Promise<HistoricoA> {
    return this.enviar<HistoricoA>(
      `excecoes/${id}/decisoes`,
      token,
      { method: 'GET' },
      historicoDe,
    );
  }

  private async enviar<T>(
    caminho: string,
    token: string,
    init: { method: 'GET' | 'POST'; body?: string },
    converter: (corpo: unknown) => T | null,
  ): Promise<T> {
    const url = `${this.config.get('A_API_URL', { infer: true }).replace(/\/+$/, '')}/${caminho}`;
    let resposta: Response;
    try {
      resposta = await fetch(url, {
        ...init,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          ...(init.body !== undefined && {
            'content-type': 'application/json',
          }),
        },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
    }
    if (STATUS_REPASSADOS.includes(resposta.status)) {
      const mensagem = mensagemDe(await resposta.json().catch(() => null));
      throw new HttpException(
        {
          statusCode: resposta.status,
          message: mensagem ?? 'requisição recusada',
        },
        resposta.status,
      );
    }
    try {
      if (!resposta.ok) {
        this.logger.warn(
          `${init.method} decisoes respondeu ${resposta.status}`,
        );
        await resposta.body?.cancel();
        throw new Error();
      }
      const convertido = converter(await resposta.json());
      if (convertido === null) {
        throw new Error();
      }
      return convertido;
    } catch {
      throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
    }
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
