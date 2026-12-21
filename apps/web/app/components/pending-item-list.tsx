import type { PendingItem, Result } from "../../lib/types";
import styles from "../cockpit.module.css";

const REASONS: Record<string, string> = {
  NO_PRICE_IN_FORCE: "Sem preço vigente na data de execução do serviço",
};

export function PendingItemList({
  result,
}: {
  result: Result<PendingItem>;
}) {
  if (!result.ok) {
    return (
      <p role="alert" className={styles.error}>
        Não foi possível carregar as pendências agora. Tente novamente em
        instantes.
      </p>
    );
  }
  if (result.data.length === 0) {
    return (
      <p className={styles.empty}>
        Nenhuma pendência na sua regional: todas as faturas têm boletim e preço
        vigente para serem auditadas.
      </p>
    );
  }
  return (
    <div
      className={styles.scroller}
      role="region"
      aria-label="Lista de pendências"
      tabIndex={0}
    >
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Contrato</th>
            <th scope="col">Regional</th>
            <th scope="col">Documento</th>
            <th scope="col">Motivo</th>
          </tr>
        </thead>
        <tbody>
          {result.data.map((pendingItem) => (
            <tr key={pendingItem.id}>
              <td>{pendingItem.contractCode}</td>
              <td>{pendingItem.regionCode}</td>
              <td>{pendingItem.miroDocNumber}</td>
              <td>{REASONS[pendingItem.reason] ?? pendingItem.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
