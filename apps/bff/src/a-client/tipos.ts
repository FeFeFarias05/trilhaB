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
  memoriaCalculo: unknown;
  cdRegional?: string;
}

export interface PendenciaA {
  id: number;
  cdContrato: string;
  idMovimento: number;
  nrDocMiro: string;
  linha: number;
  idBoletimRef: string | null;
  motivo: string;
  cdRegional?: string;
}
