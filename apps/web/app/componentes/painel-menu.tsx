"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import estilos from "../cockpit.module.css";

export function PainelMenu({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);

  return (
    <>
      <button
        ref={botao}
        type="button"
        className={estilos.botaoMenu}
        aria-expanded={aberto}
        aria-controls="menu-principal"
        onClick={() => setAberto((atual) => !atual)}
      >
        {aberto ? "Fechar menu" : "Menu"}
      </button>
      <div
        id="menu-principal"
        className={estilos.painelMenu}
        data-aberto={aberto}
        onClick={(evento) => {
          if ((evento.target as HTMLElement).closest("a")) setAberto(false);
        }}
      >
        {children}
      </div>
    </>
  );
}
