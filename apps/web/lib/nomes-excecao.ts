export const NOMES_EXCECAO: Record<string, string> = {
  E1: "Preço diferente da LPU vigente",
  E2: "Serviço fora da vigência",
  E3: "Saldo do contrato estourado",
  E4: "SLA abaixo da meta",
  E5: "Fatura sem boletim de medição",
  E6: "Estorno inconsistente",
  E7: "Quantidade faturada acima da medida",
  E8: "Faturamento residual fora do prazo",
};

export const nomeExcecao = (codigo: string): string =>
  NOMES_EXCECAO[codigo] ? `${codigo} · ${NOMES_EXCECAO[codigo]}` : codigo;
