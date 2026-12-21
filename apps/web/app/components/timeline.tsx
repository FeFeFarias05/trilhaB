import { formatDate, formatMoney } from "../../lib/format";
import type {
  TimelineEvent,
  Timeline as TimelineData,
} from "../../lib/types";
import styles from "../cockpit.module.css";

const EVENT_TYPES: Record<string, string> = {
  FINANCIAL_ADDENDUM: "Aditivo financeiro",
  EXTENSION: "Prorrogação",
  SUSPENSION: "Suspensão",
  EARLY_TERMINATION: "Encerramento antecipado",
};

const period = (start: string | null, end: string | null): string =>
  start && end
    ? `de ${formatDate(start)} a ${formatDate(end)}`
    : start
      ? `a partir de ${formatDate(start)}`
      : end
        ? `em ${formatDate(end)}`
        : "sem data";

const description = (e: TimelineEvent): string =>
  `${EVENT_TYPES[e.type] ?? e.type} ${period(e.startDate, e.endDate)}${e.amount ? `, ${formatMoney(e.amount)}` : ""}`;

export function termSummary(
  data: TimelineData,
  serviceDate: string | null,
): string | null {
  const inForce = data.termAtServiceDate;
  if (!serviceDate || !inForce) return null;
  const parts = data.events
    .filter((e) => inForce.appliedEventIds.includes(e.id))
    .map((e) => description(e).toLowerCase());
  if (inForce.currentPrice)
    parts.push(
      `preço unitário ${formatMoney(inForce.currentPrice.unitPrice)}`,
    );
  parts.push(`fim efetivo ${formatDate(inForce.effectiveEnd)}`);
  if (inForce.cutoffDate)
    parts.push(`data de corte ${formatDate(inForce.cutoffDate)}`);
  return `vigente em ${formatDate(serviceDate)}: ${parts.join("; ")}`;
}

export function Timeline({
  data,
  serviceDate,
}: {
  data: TimelineData;
  serviceDate: string | null;
}) {
  const applied = data.termAtServiceDate?.appliedEventIds ?? [];
  const currentPrice = data.termAtServiceDate?.currentPrice?.seqId;
  const summary = termSummary(data, serviceDate);
  return (
    <section aria-labelledby="timeline-title" className={styles.timeline}>
      <h2 id="timeline-title">Linha do tempo do contrato</h2>
      {summary ? (
        <p className={styles.inForce}>
          <strong>{summary}</strong>
        </p>
      ) : (
        <p>Sem boletim de medição: não há competência para destacar.</p>
      )}
      <ol className={styles.bands}>
        <li>Início do contrato em {formatDate(data.startDate)}</li>
        <li>Fim original em {formatDate(data.originalEndDate)}</li>
        {serviceDate && (
          <li className={styles.serviceDate}>
            Competência (execução do serviço) em {formatDate(serviceDate)}
          </li>
        )}
        {data.events.map((e) => {
          const suggested = e.status === "SUGGESTED";
          const classes = [
            suggested ? styles.suggested : "",
            applied.includes(e.id) && !suggested ? styles.applied : "",
          ].join(" ");
          return (
            <li key={e.id} className={classes}>
              {description(e)}
              {suggested && " (sugerido, não aprovado)"}
              {e.status === "REJECTED" && " (rejeitado)"}
              {applied.includes(e.id) && " — vale na competência"}
            </li>
          );
        })}
        {data.prices.map((p) => (
          <li
            key={p.seqId}
            className={p.seqId === currentPrice ? styles.applied : ""}
          >
            Preço {formatMoney(p.unitPrice)}{" "}
            {period(p.termStartDate, p.termEndDate)}
            {p.sourceAddendumNumber && ` (${p.sourceAddendumNumber})`}
            {p.seqId === currentPrice && " — vale na competência"}
          </li>
        ))}
      </ol>
    </section>
  );
}
