import Link from "next/link";
import estilos from "../cockpit.module.css";

export type Aba = "excecoes" | "pendencias" | "sugestoes";

export function Abas({ ativa }: { ativa: Aba }) {
  return (
    <nav aria-label="Seções" className={estilos.abas}>
      <Link
        href="/"
        className={estilos.aba}
        aria-current={ativa === "excecoes" ? "page" : undefined}
      >
        Exceções
      </Link>
      <Link
        href="/?aba=pendencias"
        className={estilos.aba}
        aria-current={ativa === "pendencias" ? "page" : undefined}
      >
        Pendências
      </Link>
      <Link
        href="/?aba=sugestoes"
        className={estilos.aba}
        aria-current={ativa === "sugestoes" ? "page" : undefined}
      >
        Sugestões da IA
      </Link>
    </nav>
  );
}
