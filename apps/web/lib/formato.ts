const DECIMAL = /^(-)?(\d+)(?:\.(\d+))?$/;

export function formatarMoeda(valor: string | null): string {
  if (valor === null) return "—";
  const partes = DECIMAL.exec(valor);
  if (!partes) return valor;
  const [, sinal = "", inteiro, fracao = ""] = partes;
  const milhares = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${milhares},${fracao.padEnd(2, "0")}`;
}

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatarData(valor: string | null): string {
  if (valor === null) return "—";
  const partes = DATA.exec(valor);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : valor;
}
