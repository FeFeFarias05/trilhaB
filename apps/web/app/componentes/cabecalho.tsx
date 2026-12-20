import type { Sessao } from "../../lib/sessao";
import estilos from "../cockpit.module.css";
import { Sair } from "./sair";

function descrever({ papel, regional }: Sessao): string {
  const nome = papel === "AUDITOR" ? "Auditor" : "Gestor";
  return `${nome} · ${regional ? `Regional ${regional}` : "Todas as regionais"}`;
}

export function Cabecalho({ sessao }: { sessao: Sessao }) {
  return (
    <header className={estilos.cabecalho}>
      <h1 className={estilos.titulo}>Cockpit de Auditoria</h1>
      <div className={estilos.usuario}>
        <span>{descrever(sessao)}</span>
        <Sair />
      </div>
    </header>
  );
}
