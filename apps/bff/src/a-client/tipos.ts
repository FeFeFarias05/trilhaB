export interface FiltrosA {
  cdContrato?: string;
  cdRegional?: string;
}

export interface ExcecaoA {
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

export interface PendenciaA {
  id: number;
  cdContrato: string;
  idMovimento: number;
  nrDocMiro: string;
  linha: number;
  idBoletimRef: string | null;
  motivo: string;
  cdRegional: string;
}

export interface DecisaoA {
  acao: string;
  motivo: string | null;
  comentario: string | null;
  decisor: string;
  dtDecisao: string;
}

export interface ResultadoDecisaoA {
  id: number;
  cdRegional: string;
  status: string;
  decisao: DecisaoA;
}

export interface HistoricoA {
  id: number;
  cdRegional: string;
  status: string;
  decisoes: DecisaoA[];
}

export interface ClausulaA {
  tipo: string;
  texto: string;
  nmArquivo: string | null;
}

export interface WorkspaceA {
  excecao: ExcecaoA;
  competencia: string | null;
  linhaDoTempo: Record<string, unknown>;
  clausula: ClausulaA | null;
  semClausula: string | null;
}

export interface SugestaoA {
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

export interface FalhaExtracaoA {
  idAnexo: string;
  cdContrato: string;
  cdRegional: string;
  nmArquivo: string;
  tentativas: number;
}

export interface ContextoA {
  contrato: {
    cdContrato: string;
    cdCategoria: string;
    cdRegional: string;
    dtInicio: string;
    dtFimOriginal: string;
    dtFimEfetivo: string;
    vlTetoInicial: string;
    saldo: { tetoTotal: string; consumido: string; disponivel: string } | null;
  };
  eventos: Record<string, unknown>[];
  precos: Record<string, unknown>[];
  clausulas: Record<string, unknown>[];
  excecoes: Record<string, unknown>[];
  truncado: string[];
}
