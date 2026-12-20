import { formatarMoeda } from "../../lib/formato";
import type { Indicadores } from "../../lib/indicadores";
import estilos from "../cockpit.module.css";

const numero = (valor: number | null): string =>
  valor === null ? "—" : String(valor);

export function FaixaIndicadores({ valores }: { valores: Indicadores }) {
  const cartoes: [string, string][] = [
    ["Alertas abertos", numero(valores.abertas)],
    ["Gravidade alta", numero(valores.altas)],
    ["Cobrado a maior", formatarMoeda(valores.cobradoAMaior)],
    ["Sugestões da IA esperando", numero(valores.sugestoes)],
  ];
  return (
    <ul className={estilos.faixaIndicadores} aria-label="Resumo">
      {cartoes.map(([rotulo, valor]) => (
        <li key={rotulo} className={estilos.indicador}>
          <span className={estilos.rotuloIndicador}>{rotulo}</span>
          <span className={estilos.valorIndicador}>{valor}</span>
        </li>
      ))}
    </ul>
  );
}
