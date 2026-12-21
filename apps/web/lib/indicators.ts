import type { Excecao, Resultado, Sugestao } from "./tipos";

export interface Indicadores {
  abertas: number | null;
  altas: number | null;
  cobradoAMaior: string | null;
  sugestoes: number | null;
}

const DECIMAL = /^(\d+)(?:\.(\d{1,2}))?$/;

const centavos = (valor: string | null): bigint | null => {
  const partes = valor === null ? null : DECIMAL.exec(valor);
  if (!partes) return null;
  return (
    BigInt(partes[1]) * BigInt(100) + BigInt((partes[2] ?? "").padEnd(2, "0"))
  );
};

const reais = (total: bigint): string =>
  `${total / BigInt(100)}.${String(total % BigInt(100)).padStart(2, "0")}`;

const somar = (valores: (string | null)[]): string | null => {
  let total = BigInt(0);
  for (const valor of valores) {
    const parcela = centavos(valor);
    if (parcela === null) return null;
    total += parcela;
  }
  return reais(total);
};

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
      ? somar(
          abertas
            .filter((e) => e.sentido === "A_MAIOR")
            .map((e) => e.diferenca),
        )
      : null,
    sugestoes: sugestoes.ok ? sugestoes.dados.length : null,
  };
}
