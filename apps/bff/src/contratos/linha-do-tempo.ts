import type { ContextoA } from '../a-client/tipos';

type Item = Record<string, unknown>;

const quando = (item: Item, ...campos: string[]): string => {
  for (const campo of campos) {
    const valor = item[campo];
    if (typeof valor === 'string') return valor;
  }
  return '';
};

export function linhaDoTempoDe({
  contrato,
  eventos,
  precos,
  truncado,
}: ContextoA) {
  const porItem = new Map<string, Item[]>();
  for (const preco of precos) {
    const item = String(preco.cdItemServico);
    porItem.set(item, [...(porItem.get(item) ?? []), preco]);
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
    eventos: [...eventos].sort((a, b) =>
      quando(a, 'dtInicio', 'dtFim').localeCompare(
        quando(b, 'dtInicio', 'dtFim'),
      ),
    ),
    precos: [...porItem.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cdItemServico, versoes]) => ({
        cdItemServico,
        versoes: versoes
          .map((versao) =>
            Object.fromEntries(
              Object.entries(versao).filter(
                ([campo]) => campo !== 'cdItemServico',
              ),
            ),
          )
          .sort((a, b) =>
            quando(a, 'dtInicioVigencia').localeCompare(
              quando(b, 'dtInicioVigencia'),
            ),
          ),
      })),
    truncado,
  };
}
