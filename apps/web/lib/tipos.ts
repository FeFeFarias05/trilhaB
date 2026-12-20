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
