import Link from "next/link";
import { formatMoney } from "../../lib/format";
import { exceptionName } from "../../lib/exception-names";
import type { Exception, Result } from "../../lib/types";
import styles from "../cockpit.module.css";

export const SEVERITIES: Record<string, { text: string; cssClass: string }> = {
  HIGH: { text: "Alta", cssClass: styles.high },
  MEDIUM: { text: "Média", cssClass: styles.medium },
  LOW: { text: "Baixa", cssClass: styles.low },
};

export const STATUS: Record<string, string> = {
  OPEN: "Aberta",
  APPROVED: "Aprovada",
  REJECTED: "Rejeitada",
};

const DIRECTIONS: Record<string, string> = {
  ABOVE: "a maior",
  BELOW: "a menor",
};

export const differenceWithDirection = (exception: Exception): string =>
  exception.difference === null
    ? "—"
    : `${formatMoney(exception.difference)}${exception.direction ? ` ${DIRECTIONS[exception.direction] ?? exception.direction}` : ""}`;

export function Severity({ amount: value }: { amount: string }) {
  const severity = SEVERITIES[value];
  return (
    <span className={`${styles.badge} ${severity?.cssClass ?? ""}`}>
      {severity?.text ?? value}
    </span>
  );
}

export function ExceptionList({
  result,
  showRegion = false,
}: {
  result: Result<Exception>;
  showRegion?: boolean;
}) {
  if (!result.ok) {
    return (
      <p role="alert" className={styles.error}>
        Não foi possível carregar as exceções agora. Tente novamente em
        instantes.
      </p>
    );
  }
  if (result.data.length === 0) {
    return (
      <p className={styles.empty}>
        Nenhuma exceção encontrada para a sua regional: nenhuma fatura auditada
        diverge do contrato.
      </p>
    );
  }
  return (
    <div
      className={styles.scroller}
      role="region"
      aria-label="Lista de exceções"
      tabIndex={0}
    >
      <table
        role="table"
        className={`${styles.table} ${styles.cardTable}`}
      >
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Gravidade
            </th>
            <th role="columnheader" scope="col">
              Exceção
            </th>
            <th role="columnheader" scope="col">
              Contrato
            </th>
            {showRegion && (
              <th role="columnheader" scope="col">
                Regional
              </th>
            )}
            <th role="columnheader" scope="col" className={styles.numeric}>
              Diferença
            </th>
            <th role="columnheader" scope="col">
              Status
            </th>
            <th role="columnheader" scope="col">
              <span className={styles.srOnly}>Ação</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {result.data.map((exception) => (
            <tr key={exception.id} role="row">
              <td role="cell" data-label="Gravidade">
                <Severity amount={exception.severity} />
              </td>
              <td
                role="cell"
                data-label="Exceção"
                className={styles.exceptionName}
              >
                {exceptionName(exception.code)}
              </td>
              <td role="cell" data-label="Contrato">
                {exception.contractCode}
              </td>
              {showRegion && (
                <td role="cell" data-label="Regional">
                  {exception.regionCode}
                </td>
              )}
              <td
                role="cell"
                data-label="Diferença"
                className={styles.numeric}
              >
                {differenceWithDirection(exception)}
              </td>
              <td role="cell" data-label="Status">
                {STATUS[exception.status] ?? exception.status}
                {exception.obsolete && (
                  <span className={styles.obsolete}>
                    não detectada na última auditoria
                  </span>
                )}
              </td>
              <td role="cell">
                <Link
                  href={`/exceptions/${exception.id}`}
                  className={styles.linkButton}
                  aria-label={`Abrir alerta ${exceptionName(exception.code)} do contrato ${exception.contractCode}`}
                >
                  Abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
