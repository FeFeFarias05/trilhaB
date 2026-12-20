import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buscarBff } from "../lib/bff";
import { COOKIE_TOKEN, lerSessao } from "../lib/sessao";
import type { Excecao, FalhaExtracao, Pendencia, Sugestao } from "../lib/tipos";
import { Abas } from "./componentes/abas";
import { Cabecalho } from "./componentes/cabecalho";
import { ListaExcecoes } from "./componentes/lista-excecoes";
import { ListaPendencias } from "./componentes/lista-pendencias";
import { Sugestoes } from "./componentes/sugestoes";
import estilos from "./cockpit.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; situacao?: string }>;
}) {
  const { aba, situacao } = await searchParams;
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  const sessao = token ? lerSessao(token) : null;
  if (!sessao) redirect("/login?expirou=1");

  const ativa = aba === "pendencias" || aba === "sugestoes" ? aba : "excecoes";
  const decididas = situacao === "DECIDIDA" ? "DECIDIDA" : "PENDENTE";

  return (
    <main className={estilos.pagina}>
      <Cabecalho sessao={sessao} />
      <Abas ativa={ativa} />
      {ativa === "pendencias" ? (
        <ListaPendencias resultado={await buscarBff<Pendencia>("/pendencias")} />
      ) : ativa === "sugestoes" ? (
        <Sugestoes
          situacao={decididas}
          sugestoes={await buscarBff<Sugestao>(`/suggestions?situacao=${decididas}`)}
          falhas={await buscarBff<FalhaExtracao>("/extraction/failures")}
          podeDecidir={sessao.papel === "AUDITOR"}
        />
      ) : (
        <ListaExcecoes
          resultado={await buscarBff<Excecao>("/exceptions")}
          podeDecidir={sessao.papel === "AUDITOR"}
        />
      )}
    </main>
  );
}
