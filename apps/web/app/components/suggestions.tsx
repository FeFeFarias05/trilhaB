"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  formatDate,
  formatDateTime,
  formatMoney,
} from "../../lib/format";
import type { ExtractionFailure, Result, Suggestion } from "../../lib/types";
import styles from "../cockpit.module.css";

type SuggestionState = "PENDING" | "DECIDED";
type Action = "APPROVE" | "REJECT" | "REOPEN";

const EVENT_TYPES: Record<string, string> = {
  SUSPENSION: "Suspensão",
  EXTENSION: "Prorrogação",
  EARLY_TERMINATION: "Encerramento antecipado",
  FINANCIAL_ADDENDUM: "Aditivo de valor",
};

export const SUGGESTION_REASONS: Record<string, string> = {
  WRONG_DATE: "Data errada",
  WRONG_TYPE: "Tipo errado",
  NOT_AN_EVENT: "Não é um evento",
  EXCERPT_DOES_NOT_SUPPORT: "O trecho não sustenta a sugestão",
  OTHER: "Outro",
};

const STATUS: Record<string, string> = {
  APPROVED: "Aprovada",
  REJECTED: "Rejeitada",
};
const ACTIONS: Record<Action, string> = {
  APPROVE: "Aprovar",
  REJECT: "Rejeitar",
  REOPEN: "Reabrir",
};
const MIN = 10;
const MAX = 500;

export function describeSuggestion(s: Suggestion): string {
  const type = EVENT_TYPES[s.type] ?? s.type;
  if (s.type === "SUSPENSION")
    return `${type} de ${formatDate(s.startDate)} a ${formatDate(s.endDate)}`;
  if (s.type === "EXTENSION") return `${type} até ${formatDate(s.endDate)}`;
  if (s.type === "EARLY_TERMINATION")
    return `${type} em ${formatDate(s.endDate)}`;
  return `${type} de ${formatMoney(s.amount)}`;
}

export function readableSource(source: string | null): string {
  if (!source) return "Origem não registrada";
  return source.startsWith("mock")
    ? "Leitor de padrões, sem IA"
    : `Gemini (${source})`;
}

function consequence(action: Action, s: Suggestion): string | null {
  const type = (EVENT_TYPES[s.type] ?? s.type).toLowerCase();
  if (action === "APPROVE")
    return `Aprovar faz a ${type} valer no cálculo e refaz a auditoria do contrato ${s.contractCode}.`;
  if (action === "REOPEN" && s.status === "APPROVED") {
    return `Reabrir uma sugestão aprovada tira o evento do cálculo e refaz a auditoria do contrato ${s.contractCode}.`;
  }
  return null;
}

function success(action: Action, s: Suggestion): string {
  if (action === "APPROVE")
    return `Aprovada. A auditoria do ${s.contractCode} foi refeita.`;
  if (action === "REJECT") return "Rejeitada.";
  return s.status === "APPROVED"
    ? `Reaberta. Ela voltou para Esperando decisão, e a auditoria do ${s.contractCode} foi refeita.`
    : "Reaberta. Ela voltou para Esperando decisão.";
}

function localError(
  action: Action,
  reason: string,
  comment: string,
): string | null {
  const size = comment.trim().length;
  if (action === "REJECT" && !reason) return "Escolha o motivo da rejeição.";
  if (action === "REOPEN" && size < MIN)
    return `A justificativa precisa ter pelo menos ${MIN} caracteres.`;
  if (comment.length > MAX)
    return `O comentário pode ter até ${MAX} caracteres.`;
  return null;
}

async function send(url: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return null;
  }
}

function DecisionForm({
  suggestion,
  action,
  onClose,
  onDone,
}: {
  suggestion: Suggestion;
  action: Action;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const base = useId();
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const reasonField = useRef<HTMLSelectElement>(null);
  const commentField = useRef<HTMLTextAreaElement>(null);
  const notice = consequence(action, suggestion);

  useEffect(
    () =>
      (action === "REJECT" ? reasonField : commentField).current?.focus(),
    [action],
  );

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = localError(action, reason, comment);
    if (local) {
      setError(local);
      return;
    }
    setSending(true);
    setError(null);
    const response = await send(`/api/suggestions/${suggestion.id}/decision`, {
      action,
      ...(action === "REJECT" && { reason }),
      ...(comment.trim() && { comment: comment.trim() }),
    });
    setSending(false);
    if (response?.status === 401) router.replace("/login?expired=1");
    else if (response?.status === 201) onDone(success(action, suggestion));
    else if (response?.status === 409)
      onDone(
        "Outra pessoa já decidiu esta sugestão. A lista foi atualizada.",
      );
    else if (response?.status === 404)
      onDone("Esta sugestão não existe mais. A lista foi atualizada.");
    else setError("Não foi possível registrar a decisão. Tente novamente.");
  }

  return (
    <form
      className={styles.decisionForm}
      onSubmit={confirm}
      aria-label={`${ACTIONS[action]} sugestão ${suggestion.id}`}
      noValidate
    >
      {notice && <p className={styles.notice}>{notice}</p>}
      {action === "REJECT" && (
        <>
          <label htmlFor={`${base}-reason`}>Motivo</label>
          <select
            id={`${base}-reason`}
            ref={reasonField}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="">Escolha…</option>
            {Object.entries(SUGGESTION_REASONS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor={`${base}-comment`}>
        {action === "REOPEN"
          ? `Justificativa (${MIN} a ${MAX} caracteres)`
          : "Comentário (opcional)"}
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
        <button type="button" className={styles.button} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function SuggestionCard({
  suggestion,
  canDecide,
  onDone,
}: {
  suggestion: Suggestion;
  canDecide: boolean;
  onDone: (message: string) => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const source = useRef<HTMLButtonElement | null>(null);
  const decided = suggestion.status !== "SUGGESTED";
  const actions: Action[] = !canDecide
    ? []
    : decided
      ? ["REOPEN"]
      : ["APPROVE", "REJECT"];

  return (
    <li className={styles.suggestionCard}>
      <h3 id={`suggestion-${suggestion.id}`} className={styles.suggestionTitle}>
        {describeSuggestion(suggestion)}
      </h3>
      <p className={styles.help}>
        Contrato {suggestion.contractCode} · Regional {suggestion.regionCode} ·{" "}
        {readableSource(suggestion.extractionSource)}
      </p>
      {suggestion.literalExcerpt && (
        <figure className={styles.excerpt}>
          <blockquote>{suggestion.literalExcerpt}</blockquote>
          {suggestion.fileName && <figcaption>{suggestion.fileName}</figcaption>}
        </figure>
      )}
      {decided && (
        <p>
          <strong>{STATUS[suggestion.status] ?? suggestion.status}</strong> por{" "}
          {suggestion.decidedBy ?? "usuário removido"}
          {suggestion.decidedAt && ` em ${formatDateTime(suggestion.decidedAt)}`}
          {suggestion.rejectionReason &&
            ` · ${SUGGESTION_REASONS[suggestion.rejectionReason] ?? suggestion.rejectionReason}`}
          {suggestion.decisionComment && ` · “${suggestion.decisionComment}”`}
        </p>
      )}
      {actions.length > 0 && (
        <div className={styles.actionButtons}>
          {actions.map((a) => (
            <button
              key={a}
              type="button"
              className={styles.button}
              aria-expanded={action === a}
              aria-describedby={`suggestion-${suggestion.id}`}
              onClick={(e) => {
                source.current = e.currentTarget;
                setAction(a);
              }}
            >
              {ACTIONS[a]}
            </button>
          ))}
        </div>
      )}
      {action && (
        <DecisionForm
          key={action}
          suggestion={suggestion}
          action={action}
          onClose={() => {
            setAction(null);
            source.current?.focus();
          }}
          onDone={(message) => {
            setAction(null);
            onDone(message);
          }}
        />
      )}
    </li>
  );
}

export function Suggestions({
  state,
  suggestions,
  failures,
  canDecide,
}: {
  state: SuggestionState;
  suggestions: Result<Suggestion>;
  failures: Result<ExtractionFailure>;
  canDecide: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [failureError, setFailureError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState<string | null>(null);
  const messageRegion = useRef<HTMLParagraphElement>(null);

  function finish(text: string) {
    setMessage(text);
    messageRegion.current?.focus();
    router.refresh();
  }

  async function retry(failure: ExtractionFailure) {
    setFailureError(null);
    setRequesting(failure.attachmentId);
    const response = await send(
      `/api/extraction/${failure.attachmentId}/retry`,
      {},
    );
    setRequesting(null);
    if (response?.status === 401) router.replace("/login?expired=1");
    else if (response?.ok) {
      finish(`O documento ${failure.fileName} voltou para a fila de leitura.`);
    } else if (response?.status === 409) {
      finish(
        `Outra pessoa já pediu nova leitura de ${failure.fileName}. A lista foi atualizada.`,
      );
    } else if (response?.status === 404) {
      finish(
        `O documento ${failure.fileName} não existe mais. A lista foi atualizada.`,
      );
    } else
      setFailureError("Não foi possível pedir uma nova leitura. Tente novamente.");
  }

  const list = failures.ok ? failures.data : [];

  return (
    <div>
      {list.length > 0 && (
        <div
          role="region"
          aria-label="Documentos com falha"
          className={styles.failureBand}
        >
          <p>
            <strong>
              {list.length === 1
                ? "1 documento não pôde ser lido pela IA."
                : `${list.length} documentos não puderam ser lidos pela IA.`}
            </strong>
          </p>
          <ul>
            {list.map((f) => (
              <li key={f.attachmentId}>
                {f.fileName} (contrato {f.contractCode}, {f.attempts}{" "}
                tentativas){" "}
                {canDecide && (
                  <button
                    type="button"
                    className={styles.button}
                    aria-label={`Tentar de novo: ${f.fileName}`}
                    disabled={requesting === f.attachmentId}
                    onClick={() => retry(f)}
                  >
                    Tentar de novo
                  </button>
                )}
              </li>
            ))}
          </ul>
          {failureError && (
            <p role="alert" className={styles.error}>
              {failureError}
            </p>
          )}
        </div>
      )}
      <nav aria-label="Situação das sugestões" className={styles.tabs}>
        <Link
          href="/?tab=suggestions"
          className={styles.tab}
          aria-current={state === "PENDING" ? "page" : undefined}
        >
          Esperando decisão
        </Link>
        <Link
          href="/?tab=suggestions&state=DECIDED"
          className={styles.tab}
          aria-current={state === "DECIDED" ? "page" : undefined}
        >
          Já decididas
        </Link>
      </nav>
      <p
        role="status"
        ref={messageRegion}
        tabIndex={-1}
        className={styles.notice}
      >
        {message}
      </p>
      {!suggestions.ok ? (
        <p role="alert" className={styles.error}>
          Não foi possível carregar as sugestões agora. Tente novamente em
          instantes.
        </p>
      ) : suggestions.data.length === 0 ? (
        <p className={styles.empty}>
          {state === "PENDING"
            ? "Nenhuma sugestão esperando decisão."
            : "Nenhuma sugestão decidida ainda."}
        </p>
      ) : (
        <ul className={styles.suggestionList}>
          {suggestions.data.map((s) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              canDecide={canDecide}
              onDone={finish}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
