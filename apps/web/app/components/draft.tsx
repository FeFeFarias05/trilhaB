"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "../cockpit.module.css";

type DraftState = "loading" | "ready" | "error" | "limit";

export function Draft({ id }: { id: number }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [state, setState] = useState<DraftState>("loading");
  const [copyLabel, setCopyLabel] = useState<
    "Copiar" | "Copiada" | "Não foi possível copiar"
  >("Copiar");

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/exceptions/${id}/draft`, {
        signal: controller.signal,
      });
      if (response.status === 401) {
        router.push("/login?expired=1");
        return;
      }
      if (response.status === 429) {
        setState("limit");
        return;
      }
      if (!response.ok || !response.body) throw new Error();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (
        let part = await reader.read();
        !part.done;
        part = await reader.read()
      ) {
        const chunk = decoder.decode(part.value, { stream: true });
        setText((current) => current + chunk);
      }
      const rest = decoder.decode();
      if (rest) setText((current) => current + rest);
      setState("ready");
    })().catch(() => {
      if (!controller.signal.aborted) setState("error");
    });
    return () => controller.abort();
  }, [id, router]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyLabel("Copiada");
    } catch {
      setCopyLabel("Não foi possível copiar");
    }
  }

  return (
    <section className={styles.column} aria-labelledby="draft-title">
      <h2 id="draft-title">Minuta de notificação</h2>
      <p className={styles.source}>
        Gerada por IA a partir do cálculo e da cláusula. Revise antes de enviar.
      </p>
      <div aria-live="polite" aria-busy={state === "loading"}>
        {state === "loading" && text === "" && <p>Gerando minuta…</p>}
        {text && <pre className={styles.draft}>{text}</pre>}
        {state === "limit" && (
          <p role="alert" className={styles.error}>
            Limite de 20 minutas por minuto atingido. Aguarde um minuto e
            recarregue a página.
          </p>
        )}
        {state === "error" && (
          <p role="alert" className={styles.error}>
            Não foi possível gerar a minuta agora. Recarregue a página para
            tentar de novo.
          </p>
        )}
      </div>
      {state === "ready" && (
        <button type="button" className={styles.button} onClick={copy}>
          {copyLabel}
        </button>
      )}
    </section>
  );
}
