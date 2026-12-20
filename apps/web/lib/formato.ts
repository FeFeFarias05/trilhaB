const DECIMAL = /^(-)?(\d+)(?:\.(\d+))?$/;

export function formatarMoeda(valor: string | null): string {
  if (valor === null) return "—";
  const partes = DECIMAL.exec(valor);
  if (!partes) return valor;
  const [, sinal = "", inteiro, fracao = ""] = partes;
  const milhares = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${milhares},${fracao.padEnd(2, "0")}`;
}
