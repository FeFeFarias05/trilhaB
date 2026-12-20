import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buscarBff } from "../lib/bff";
import { COOKIE_TOKEN, lerSessao } from "../lib/sessao";
import type { Excecao, Pendencia } from "../lib/tipos";
import { Abas } from "./componentes/abas";
import { Cabecalho } from "./componentes/cabecalho";
import { ListaExcecoes } from "./componentes/lista-excecoes";
import { ListaPendencias } from "./componentes/lista-pendencias";
import estilos from "./cockpit.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const { aba } = await searchParams;
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  const sessao = token ? lerSessao(token) : null;
  if (!sessao) redirect("/login?expirou=1");

  const pendencias = aba === "pendencias";

  return (
    <main className={estilos.pagina}>
      <Cabecalho sessao={sessao} />
      <Abas ativa={pendencias ? "pendencias" : "excecoes"} />
      {pendencias ? (
        <ListaPendencias resultado={await buscarBff<Pendencia>("/pendencias")} />
      ) : (
        <ListaExcecoes
          resultado={await buscarBff<Excecao>("/exceptions")}
          podeDecidir={sessao.papel === "AUDITOR"}
        />
      )}
    </main>
  );
}
