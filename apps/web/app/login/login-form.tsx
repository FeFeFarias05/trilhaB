"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import estilos from "./login.module.css";

const MENSAGENS: Record<number, string> = {
  401: "E-mail ou senha incorretos.",
  429: "Muitas tentativas. Aguarde um minuto e tente de novo.",
};

const MENSAGEM_INDISPONIVEL =
  "Serviço indisponível no momento. Tente novamente em instantes.";

export function FormularioLogin({ expirou = false }: { expirou?: boolean }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    setErro(null);
    setEnviando(true);
    try {
      const resposta = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: dados.get("email"),
          senha: dados.get("senha"),
        }),
      });
      if (resposta.ok) {
        router.replace("/");
        return;
      }
      setErro(MENSAGENS[resposta.status] ?? MENSAGEM_INDISPONIVEL);
    } catch {
      setErro(MENSAGEM_INDISPONIVEL);
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={entrar} className={estilos.cartao}>
      <h1 className={estilos.titulo}>Entrar no cockpit</h1>
      {expirou && (
        <p role="status" className={estilos.aviso}>
          Sua sessão expirou. Entre novamente.
        </p>
      )}
      {erro && (
        <p role="alert" className={estilos.erro}>
          {erro}
        </p>
      )}
      <div className={estilos.campo}>
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </div>
      <div className={estilos.campo}>
        <label htmlFor="senha">Senha</label>
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <button type="submit" className={estilos.botao} disabled={enviando}>
        {enviando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
