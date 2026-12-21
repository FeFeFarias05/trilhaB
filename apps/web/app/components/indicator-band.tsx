import { formatarMoeda } from "../../lib/formato";
import type { Indicadores } from "../../lib/indicadores";
import estilos from "../cockpit.module.css";
import { Icone, type NomeIcone } from "./icone";

const numero = (valor: number | null): string =>
  valor === null ? "—" : String(valor);

export function FaixaIndicadores({ valores }: { valores: Indicadores }) {
  const cartoes: [string, string, string, NomeIcone][] = [
    [
      "Alertas abertos",
      numero(valores.abertas),
      "Esperando decisão do auditor",
      "alerta",
    ],
    [
      "Gravidade alta",
      numero(valores.altas),
      "Entre os alertas abertos",
      "alerta",
    ],
    [
      "Cobrado a maior",
      formatarMoeda(valores.cobradoAMaior),
      "Soma das diferenças a maior em aberto",
      "moeda",
    ],
    [
      "Sugestões da IA esperando",
      numero(valores.sugestoes),
      "Só valem depois de aprovadas",
      "ia",
    ],
  ];
  return (
    <ul className={estilos.faixaIndicadores} aria-label="Resumo">
      {cartoes.map(([rotulo, valor, apoio, icone]) => (
        <li key={rotulo} className={estilos.indicador}>
          <span className={estilos.iconeIndicador}>
            <Icone nome={icone} />
          </span>
          <span className={estilos.rotuloIndicador}>{rotulo}</span>
          <span className={estilos.valorIndicador}>{valor}</span>
          <span className={estilos.apoioIndicador}>{apoio}</span>
        </li>
      ))}
    </ul>
  );
}
