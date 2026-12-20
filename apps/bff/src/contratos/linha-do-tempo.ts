import type { ContextoA } from '../a-client/tipos';

const textoOuNulo = (v: unknown): string | null =>
  typeof v === 'string' ? v : null;
const numeroOuNulo = (v: unknown): number | null =>
  typeof v === 'number' ? v : null;

export interface EventoDaLinha {
  tipo: string | null;
  origem: string | null;
  dtInicio: string | null;
  dtFim: string | null;
  valor: string | null;
  trechoLiteral: string | null;
}

export interface VersaoDePreco {
  vlUnitario: string | null;
  dtInicioVigencia: string | null;
  dtFimVigencia: string | null;
  nrAditivoOrigem: number | null;
}

export interface LinhaDoTempo {
  contrato: Pick<
    ContextoA['contrato'],
    | 'cdContrato'
    | 'cdCategoria'
    | 'cdRegional'
    | 'dtInicio'
    | 'dtFimOriginal'
    | 'dtFimEfetivo'
  >;
  eventos: EventoDaLinha[];
  precos: { cdItemServico: string; versoes: VersaoDePreco[] }[];
  truncado: string[];
}

export function linhaDoTempoDe({
  contrato,
  eventos,
  precos,
  truncado,
}: ContextoA): LinhaDoTempo {
  const porItem = new Map<string, VersaoDePreco[]>();
  for (const p of precos) {
    const item = textoOuNulo(p.cdItemServico) ?? '';
    porItem.set(item, [
      ...(porItem.get(item) ?? []),
      {
        vlUnitario: textoOuNulo(p.vlUnitario),
        dtInicioVigencia: textoOuNulo(p.dtInicioVigencia),
        dtFimVigencia: textoOuNulo(p.dtFimVigencia),
        nrAditivoOrigem: numeroOuNulo(p.nrAditivoOrigem),
      },
    ]);
  }
  return {
    contrato: {
      cdContrato: contrato.cdContrato,
      cdCategoria: contrato.cdCategoria,
      cdRegional: contrato.cdRegional,
      dtInicio: contrato.dtInicio,
      dtFimOriginal: contrato.dtFimOriginal,
      dtFimEfetivo: contrato.dtFimEfetivo,
    },
    eventos: eventos.map((e) => ({
      tipo: textoOuNulo(e.tipo),
      origem: textoOuNulo(e.origem),
      dtInicio: textoOuNulo(e.dtInicio),
      dtFim: textoOuNulo(e.dtFim),
      valor: textoOuNulo(e.valor),
      trechoLiteral: textoOuNulo(e.trechoLiteral),
    })),
    precos: [...porItem].map(([cdItemServico, versoes]) => ({
      cdItemServico,
      versoes,
    })),
    truncado,
  };
}
