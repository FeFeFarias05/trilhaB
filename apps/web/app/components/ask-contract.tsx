"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import styles from "../cockpit.module.css";

const MIN = 3;
const MAX = 500;

const ERRORS: Record<number, string> = {
  400: "A pergunta precisa ter de 3 a 500 caracteres.",
  404: "Contrato não encontrado.",
  429: "Limite de 20 perguntas por minuto atingido. Aguarde um minuto.",
};

const READY_QUESTIONS = [
  "Qual é o saldo disponível do contrato?",
  "Até quando o contrato vale?",
  "Quais aditivos foram aprovados?",
];

export function AskContract({ contractCode }: { contractCode: string }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const size = question.trim().length;
  const valid = size >= MIN && size <= MAX;

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!valid || sending) return;
    const current = new AbortController();
    controller.current = current;
    setSending(true);
    setError(null);
    setResponse("");
    setAsked(question.trim());
    try {
      const res = await fetch(`/api/contracts/${contractCode}/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
        signal: current.signal,
      });
      if (res.status === 401) {
        router.push("/login?expired=1");
        return;
      }
      if (!res.ok || !res.body) {
        setError(
          ERRORS[res.status] ??
            "O assistente não está disponível agora. Tente de novo em instantes.",
        );
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (
        let part = await reader.read();
        !part.done;
        part = await reader.read()
      ) {
        const chunk = decoder.decode(part.value, { stream: true });
        setResponse((previous) => previous + chunk);
      }
      const rest = decoder.decode();
      if (rest) setResponse((previous) => previous + rest);
    } catch {
      if (!current.signal.aborted)
        setError("A resposta foi interrompida. Tente de novo.");
    } finally {
      setSending(false);
      controller.current = null;
    }
  }

  return (
    <section className={styles.assistant} aria-labelledby="assistant-title">
      <h2 id="assistant-title">Perguntar sobre o contrato {contractCode}</h2>
      <p className={styles.assistantNote}>
        Respostas geradas por IA só com os dados deste contrato, citando a
        origem de cada informação.
      </p>
      <div className={styles.chat} aria-live="polite" aria-busy={sending}>
        {asked && (
          <>
            <p className={styles.userBubble}>
              <span className={styles.srOnly}>Você perguntou: </span>
              {asked}
            </p>
            <div className={styles.aiBubble}>
              <p className={styles.bubbleLabel}>Resposta da IA</p>
              {response ? (
                <p className={styles.answer}>{response}</p>
              ) : (
                sending && <p className={styles.answer}>Pensando…</p>
              )}
            </div>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <ul aria-label="Perguntas prontas" className={styles.chips}>
        {READY_QUESTIONS.map((text) => (
          <li key={text}>
            <button
              type="button"
              className={styles.chip}
              onClick={() => setQuestion(text)}
            >
              {text}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={ask} className={styles.askForm}>
        <label htmlFor="contract-question" className={styles.srOnly}>
          Sua pergunta
        </label>
        <textarea
          id="contract-question"
          value={question}
          maxLength={MAX}
          rows={2}
          placeholder="Pergunte algo sobre este contrato…"
          aria-describedby="question-counter"
          onChange={(e) => setQuestion(e.target.value)}
        />
        <div className={styles.askActions}>
          <p id="question-counter">{`${size} de ${MAX} caracteres`}</p>
          {sending && (
            <button
              type="button"
              className={styles.button}
              onClick={() => controller.current?.abort()}
            >
              Parar
            </button>
          )}
          <button
            type="submit"
            className={styles.button}
            disabled={!valid || sending}
          >
            Perguntar
          </button>
        </div>
      </form>
    </section>
  );
}
