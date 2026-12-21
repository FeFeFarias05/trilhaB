import type { CalculationMemo } from "../../lib/types";
import { formatMemoInput, formatMemoText } from "../../lib/format";
import { MEMO_INPUTS, MEMO_VALUES } from "../../lib/memo-labels";
import styles from "../cockpit.module.css";

function isMemo(value: unknown): value is CalculationMemo {
  if (typeof value !== "object" || value === null) return false;
  const { rule, inputs, steps, result } = value as Record<string, unknown>;
  return (
    typeof rule === "string" &&
    typeof result === "string" &&
    typeof inputs === "object" &&
    inputs !== null &&
    Array.isArray(steps)
  );
}

export function CalculationMemoPanel({
  memo,
  expanded = false,
}: {
  memo: unknown;
  expanded?: boolean;
}) {
  return (
    <details className={styles.memo} open={expanded}>
      <summary>Memória de cálculo</summary>
      {isMemo(memo) ? (
        <>
          <p>
            <strong>Regra:</strong> <span>{memo.rule}</span>
          </p>
          <dl aria-label="Entradas">
            {Object.entries(memo.inputs).map(([name, value]) => (
              <div key={name} className={styles.pair}>
                <dt>{MEMO_INPUTS[name] ?? name}</dt>
                <dd>
                  {MEMO_VALUES[String(value)] ??
                    formatMemoInput(name, String(value))}
                </dd>
              </div>
            ))}
          </dl>
          <ol aria-label="Passos">
            {memo.steps.map((step, index) => (
              <li key={index}>{formatMemoText(String(step))}</li>
            ))}
          </ol>
          <p>
            <strong>Resultado:</strong>{" "}
            <span>{formatMemoText(memo.result)}</span>
          </p>
        </>
      ) : (
        <p>Memória de cálculo indisponível.</p>
      )}
    </details>
  );
}
