import type { Excecao, Resultado, Sugestao } from "./tipos";

export interface Indicadores {
  abertas: number | null;
  altas: number | null;
  cobradoAMaior: string | null;
  sugestoes: number | null;
}

const DECIMAL = /^(\d+)(?:\.(\d{1,2}))?$/;

const centavos = (valor: string | null): bigint => {
  const partes = valor === null ? null : DECIMAL.exec(valor);
  if (!partes) return BigInt(0);
  return (
    BigInt(partes[1]) * BigInt(100) + BigInt((partes[2] ?? "").padEnd(2, "0"))
  );
};

const reais = (total: bigint): string =>
  `${total / BigInt(100)}.${String(total % BigInt(100)).padStart(2, "0")}`;

export function indicadores(
  excecoes: Resultado<Excecao>,
  sugestoes: Resultado<Sugestao>,
): Indicadores {
  const abertas = excecoes.ok
    ? excecoes.dados.filter((e) => e.status === "ABERTA" && !e.obsoleta)
    : null;
  return {
    abertas: abertas?.length ?? null,
    altas: abertas?.filter((e) => e.gravidade === "ALTA").length ?? null,
    cobradoAMaior: abertas
      ? reais(
          abertas
            .filter((e) => e.sentido === "A_MAIOR")
            .reduce((soma, e) => soma + centavos(e.diferenca), BigInt(0)),
        )
      : null,
    sugestoes: sugestoes.ok ? sugestoes.dados.length : null,
  };
}
