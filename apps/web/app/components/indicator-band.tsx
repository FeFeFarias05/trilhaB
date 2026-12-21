import { formatMoney } from "../../lib/format";
import type { Indicators } from "../../lib/indicators";
import styles from "../cockpit.module.css";
import { Icon, type IconName } from "./icons";

const numeric = (value: number | null): string =>
  value === null ? "—" : String(value);

export function IndicatorBand({ values }: { values: Indicators }) {
  const cards: [string, string, string, IconName][] = [
    [
      "Alertas abertos",
      numeric(values.open),
      "Esperando decisão do auditor",
      "alert",
    ],
    [
      "Gravidade alta",
      numeric(values.high),
      "Entre os alertas abertos",
      "alert",
    ],
    [
      "Cobrado a maior",
      formatMoney(values.overcharged),
      "Soma das diferenças a maior em aberto",
      "money",
    ],
    [
      "Sugestões da IA esperando",
      numeric(values.suggestions),
      "Só valem depois de aprovadas",
      "ai",
    ],
  ];
  return (
    <ul className={styles.indicatorBand} aria-label="Resumo">
      {cards.map(([label, value, hint, icon]) => (
        <li key={label} className={styles.indicator}>
          <span className={styles.indicatorIcon}>
            <Icon name={icon} />
          </span>
          <span className={styles.indicatorLabel}>{label}</span>
          <span className={styles.indicatorValue}>{value}</span>
          <span className={styles.indicatorHint}>{hint}</span>
        </li>
      ))}
    </ul>
  );
}
