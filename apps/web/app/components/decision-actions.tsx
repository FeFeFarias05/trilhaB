"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatDateTime } from "../../lib/format";
import type { Decision } from "../../lib/types";
import styles from "../cockpit.module.css";

type Action = "APPROVE" | "REJECT" | "REOPEN";

export const REASONS: Record<string, string> = {
  PRICE_NEGOTIATED_OUTSIDE_LPU: "Preço negociado fora da LPU",
  MEASUREMENT_CORRECTED_IN_FIELD: "Medição corrigida em campo",
  ADDENDUM_NOT_RECORDED: "Aditivo não registrado",
  SOURCE_RECORD_ERROR: "Erro de cadastro na origem",
  OTHER: "Outro",
};

const ACTIONS: Record<Action, string> = {
  APPROVE: "Aprovar",
  REJECT: "Rejeitar",
  REOPEN: "Reabrir",
};
const HISTORY_NAMES: Record<string, string> = {
  APPROVE: "Aprovada",
  REJECT: "Rejeitada",
  REOPEN: "Reaberta",
};
const MIN = 10;
const MAX = 500;

function localError(
  action: Action,
  reason: string,
  comment: string,
): string | null {
  const size = comment.trim().length;
  if (action === "REJECT" && !reason) return "Escolha o motivo da rejeição.";
  if (action !== "APPROVE" && size < MIN)
    return `O comentário precisa ter pelo menos ${MIN} caracteres.`;
  if (comment.length > MAX)
    return `O comentário pode ter até ${MAX} caracteres.`;
  return null;
}

async function messageOf(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const { message } = (body ?? {}) as { message?: unknown };
  const text = Array.isArray(message) ? message.join("; ") : message;
  return typeof text === "string" && text
    ? text
    : "Não foi possível registrar a decisão.";
}

export function DecisionActions({
  id,
  status,
  canDecide,
}: {
  id: number;
  status: string;
  canDecide: boolean;
}) {
  const router = useRouter();
  const base = useId();
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<Decision[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const reasonField = useRef<HTMLSelectElement>(null);
  const commentField = useRef<HTMLTextAreaElement>(null);
  const source = useRef<HTMLButtonElement | null>(null);
  const historyButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (action === "REJECT") reasonField.current?.focus();
    else if (action) commentField.current?.focus();
  }, [action]);

  const actions: Action[] = !canDecide
    ? []
    : status === "OPEN"
      ? ["APPROVE", "REJECT"]
      : status === "APPROVED" || status === "REJECTED"
        ? ["REOPEN"]
        : [];

  function finish(message: string | null) {
    setAction(null);
    setHistory(null);
    setNotice(message);
    historyButton.current?.focus();
    router.refresh();
  }

  function openForm(chosen: Action, button: HTMLButtonElement) {
    source.current = button;
    setAction(chosen);
    setReason("");
    setComment("");
    setError(null);
    setNotice(null);
  }

  function close() {
    setAction(null);
    source.current?.focus();
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action) return;
    const local = localError(action, reason, comment);
    if (local) {
      setError(local);
      return;
    }
    setSending(true);
    setError(null);
    const body = {
      action,
      expectedStatus: status,
      ...(action === "REJECT" && { reason }),
      ...(comment.trim() && { comment: comment.trim() }),
    };
    try {
      const response = await fetch(`/api/exceptions/${id}/decisions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 201) {
        finish("Decisão registrada.");
      } else if (response.status === 409) {
        finish(
          "Este alerta mudou desde que você abriu. A lista foi atualizada.",
        );
      } else if (response.status === 404) {
        finish("Este alerta não existe mais. A lista foi atualizada.");
      } else if (response.status === 401) {
        router.replace("/login?expired=1");
      } else {
        setError(await messageOf(response));
      }
    } catch {
      setError("Não foi possível registrar a decisão. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  async function toggleHistory() {
    if (history) {
      setHistory(null);
      return;
    }
    setHistoryError(false);
    try {
      const response = await fetch(`/api/exceptions/${id}/decisions`);
      if (response.status === 401) {
        router.replace("/login?expired=1");
        return;
      }
      const body = (await response.json()) as { decisions?: Decision[] };
      if (!response.ok || !Array.isArray(body.decisions)) throw new Error();
      setHistory(body.decisions);
    } catch {
      setHistoryError(true);
    }
  }

  return (
    <div className={styles.actions}>
      <div className={styles.actionButtons}>
        {actions.map((a) => (
          <button
            key={a}
            type="button"
            className={styles.button}
            aria-expanded={action === a}
            onClick={(e) => openForm(a, e.currentTarget)}
          >
            {ACTIONS[a]}
          </button>
        ))}
        <button
          ref={historyButton}
          type="button"
          className={styles.button}
          aria-expanded={history !== null}
          onClick={toggleHistory}
        >
          Histórico
        </button>
      </div>
      <p role="status" className={styles.notice}>
        {notice}
      </p>
      {action && (
        <form
          className={styles.decisionForm}
          onSubmit={send}
          aria-label={`${ACTIONS[action]} alerta ${id}`}
          noValidate
        >
          {action === "REJECT" && (
            <>
              <label htmlFor={`${base}-reason`}>Motivo</label>
              <select
                id={`${base}-reason`}
                ref={reasonField}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              >
                <option value="">Escolha…</option>
                {Object.entries(REASONS).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </>
          )}
          <label htmlFor={`${base}-comment`}>
            Comentário{" "}
            {action === "APPROVE"
              ? "(opcional)"
              : `(${MIN} a ${MAX} caracteres)`}
          </label>
          <textarea
            id={`${base}-comment`}
            ref={commentField}
            value={comment}
            maxLength={MAX}
            rows={3}
            aria-describedby={`${base}-help`}
            onChange={(e) => setComment(e.target.value)}
          />
          <p id={`${base}-help`} className={styles.help}>
            {comment.length}/{MAX}. Não escreva dados pessoais (CPF, nome,
            telefone, e-mail).
          </p>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.actionButtons}>
            <button type="submit" className={styles.button} disabled={sending}>
              Confirmar
            </button>
            <button type="button" className={styles.button} onClick={close}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {historyError && (
        <p role="alert" className={styles.error}>
          Não foi possível carregar o histórico.
        </p>
      )}
      {history && (
        <ol
          className={styles.history}
          aria-label={`Histórico do alerta ${id}`}
        >
          {history.length === 0 && <li>Nenhuma decisão registrada.</li>}
          {history.map((d, i) => (
            <li key={i}>
              <strong>{HISTORY_NAMES[d.action] ?? d.action}</strong> por{" "}
              {d.decider ?? "usuário removido"} em{" "}
              {formatDateTime(d.decidedAt)}
              {d.reason && <> · {REASONS[d.reason] ?? d.reason}</>}
              {d.comment && <> · “{d.comment}”</>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
