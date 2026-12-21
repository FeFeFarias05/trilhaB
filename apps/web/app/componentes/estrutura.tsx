import Link from "next/link";
import type { ReactNode } from "react";
import type { Sessao } from "../../lib/sessao";
import estilos from "../cockpit.module.css";
import { Icone, type NomeIcone } from "./icone";
import { PainelMenu } from "./painel-menu";
import { Sair } from "./sair";

export type Aba = "excecoes" | "pendencias" | "sugestoes";

export type Contadores = Partial<Record<Aba, number | null>>;

const SECOES: {
  aba: Aba;
  rotulo: string;
  href: string;
  icone: NomeIcone;
  unidade: string;
}[] = [
  {
    aba: "excecoes",
    rotulo: "Exceções",
    href: "/",
    icone: "alerta",
    unidade: "abertas",
  },
  {
    aba: "pendencias",
    rotulo: "Pendências",
    href: "/?aba=pendencias",
    icone: "pendencia",
    unidade: "na lista",
  },
  {
    aba: "sugestoes",
    rotulo: "Sugestões da IA",
    href: "/?aba=sugestoes",
    icone: "ia",
    unidade: "esperando decisão",
  },
];

export function descreverSessao({ papel, regional }: Sessao): string {
  const nome = papel === "AUDITOR" ? "Auditor" : "Gestor";
  return `${nome} · ${regional ? `Regional ${regional}` : "Todas as regionais"}`;
}

const iniciais = ({ papel, regional }: Sessao): string =>
  `${papel[0]}${regional?.[0] ?? "G"}`.toUpperCase();

export function Estrutura({
  sessao,
  ativa,
  contadores = {},
  children,
}: {
  sessao: Sessao;
  ativa: Aba | null;
  contadores?: Contadores;
  children: ReactNode;
}) {
  return (
    <div className={estilos.app}>
      <header className={estilos.lateral}>
        <Link href="/" className={estilos.marca}>
          <span className={estilos.logo}>
            <Icone nome="marca" />
          </span>
          <span>
            Auditoria Contratual
            <span className={estilos.submarca}>Cockpit do auditor</span>
          </span>
        </Link>
        <PainelMenu>
          <nav aria-label="Seções" className={estilos.menu}>
            <ul>
              {SECOES.map(({ aba, rotulo, href, icone, unidade }) => {
                const total = contadores[aba];
                return (
                  <li key={aba}>
                    <Link
                      href={href}
                      className={estilos.itemMenu}
                      aria-current={ativa === aba ? "page" : undefined}
                    >
                      <Icone nome={icone} />
                      <span className={estilos.rotuloMenu}>{rotulo}</span>
                      {typeof total === "number" && (
                        <span className={estilos.contador}>
                          {total}
                          <span className={estilos.oculto}> {unidade}</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className={estilos.usuario}>
            <span className={estilos.avatar} aria-hidden="true">
              {iniciais(sessao)}
            </span>
            <span className={estilos.quem}>{descreverSessao(sessao)}</span>
            <Sair />
          </div>
        </PainelMenu>
      </header>
      <main id="conteudo" tabIndex={-1} className={estilos.conteudo}>
        {children}
      </main>
    </div>
  );
}
