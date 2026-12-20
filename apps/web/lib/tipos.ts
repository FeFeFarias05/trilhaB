export interface MemoriaCalculo {
  regra: string;
  entradas: Record<string, string>;
  passos: string[];
  resultado: string;
}

export interface Excecao {
  id: number;
  cdContrato: string;
  idMovimento: number;
  codigo: string;
  gravidade: string;
  sentido: string | null;
  valorCobrado: string | null;
  valorDevido: string | null;
  diferenca: string | null;
  status: string;
  obsoleta: boolean;
  memoriaCalculo: unknown;
  cdRegional: string;
}

export interface Pendencia {
  id: number;
  cdContrato: string;
  idMovimento: number;
  nrDocMiro: string;
  linha: number;
  idBoletimRef: string | null;
  motivo: string;
  cdRegional: string;
}

export type Resultado<T> = { ok: true; dados: T[] } | { ok: false };

export interface Decisao {
  acao: string;
  motivo: string | null;
  comentario: string | null;
  decisor: string | null;
  dtDecisao: string;
}

export interface EventoLinhaDoTempo {
  id: number;
  tipo: string;
  origem: string;
  status: string;
  dtInicio: string | null;
  dtFim: string | null;
  valor: string | null;
  trechoLiteral: string | null;
}

export interface PrecoLinhaDoTempo {
  idSeq: number;
  vlUnitario: string | null;
  dtInicioVigencia: string | null;
  dtFimVigencia: string | null;
  nrAditivoOrigem: string | null;
}

export interface LinhaDoTempo {
  dtInicio: string;
  dtFimOriginal: string;
  eventos: EventoLinhaDoTempo[];
  precos: PrecoLinhaDoTempo[];
  vigenteNaCompetencia: {
    fimEfetivo: string | null;
    dataCorte: string | null;
    suspenso: boolean;
    idEventosAplicados: number[];
    precoVigente: PrecoLinhaDoTempo | null;
  } | null;
}

export interface Workspace {
  excecao: Excecao;
  competencia: string | null;
  linhaDoTempo: LinhaDoTempo;
  clausula: { tipo: string; texto: string; nmArquivo: string | null } | null;
  semClausula: string | null;
}

export interface Sugestao {
  id: number;
  cdContrato: string;
  cdRegional: string;
  tipo: string;
  dtInicio: string | null;
  dtFim: string | null;
  valor: string | null;
  trechoLiteral: string | null;
  nmArquivo: string | null;
  origemExtracao: string | null;
  status: string;
  decididoPor: string | null;
  dtDecisao: string | null;
  motivoRejeicao: string | null;
  comentarioDecisao: string | null;
}

export interface FalhaExtracao {
  idAnexo: string;
  cdContrato: string;
  cdRegional: string;
  nmArquivo: string;
  tentativas: number;
  erro: string | null;
}
