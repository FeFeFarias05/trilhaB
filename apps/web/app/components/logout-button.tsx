"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import estilos from "../cockpit.module.css";

export function Sair() {
  const router = useRouter();

  async function sair(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    await fetch("/api/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <form method="post" action="/api/logout" onSubmit={sair}>
      <button type="submit" className={estilos.botao}>
        Sair
      </button>
    </form>
  );
}
