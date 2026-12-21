"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "../components/icons";
import styles from "./login.module.css";

const MESSAGES: Record<number, string> = {
  401: "E-mail ou senha incorretos.",
  429: "Muitas tentativas. Aguarde um minuto e tente de novo.",
};

const UNAVAILABLE_MESSAGE =
  "Serviço indisponível no momento. Tente novamente em instantes.";

export function LoginForm({ expired = false }: { expired?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    setSending(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: data.get("email"),
          password: data.get("password"),
        }),
      });
      if (response.ok) {
        router.replace("/");
        return;
      }
      setError(MESSAGES[response.status] ?? UNAVAILABLE_MESSAGE);
    } catch {
      setError(UNAVAILABLE_MESSAGE);
    }
    setSending(false);
  }

  return (
    <form onSubmit={signIn} className={styles.card}>
      <div className={styles.brand}>
        <span className={styles.mark}>
          <Icon name="alert" />
        </span>
        <span className={styles.brandText}>
          Auditoria Contratual
          <span className={styles.subBrand}>Cockpit do auditor</span>
        </span>
      </div>
      <h1 className={styles.title}>Entrar no cockpit</h1>
      <p className={styles.lead}>Acesse com seu e-mail e senha.</p>
      {expired && (
        <p role="status" className={styles.notice}>
          Sua sessão expirou. Entre novamente.
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.field}>
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </div>
      <div className={styles.field}>
        <label htmlFor="password">Senha</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <button type="submit" className={styles.button} disabled={sending}>
        {sending ? "Entrando..." : "Entrar"}
      </button>
      <p className={styles.help}>
        Ambiente de demonstração: use um dos usuários de teste descritos no
        README.
      </p>
    </form>
  );
}
