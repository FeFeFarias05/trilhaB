import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buscarBff } from "../lib/bff";
import { indicadores } from "../lib/indicadores";
import { COOKIE_TOKEN, lerSessao } from "../lib/sessao";
import type { Excecao, FalhaExtracao, Pendencia, Sugestao } from "../lib/tipos";
import { Abas } from "./componentes/abas";
import { Cabecalho } from "./componentes/cabecalho";
import { FaixaIndicadores } from "./componentes/faixa-indicadores";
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
  const [excecoes, pendentes, sugestoesDaAba, falhas, pendencias] =
    await Promise.all([
      buscarBff<Excecao>("/exceptions"),
      buscarBff<Sugestao>("/suggestions?situacao=PENDENTE"),
      ativa === "sugestoes" && decididas === "DECIDIDA"
        ? buscarBff<Sugestao>("/suggestions?situacao=DECIDIDA")
        : null,
      ativa === "sugestoes"
        ? buscarBff<FalhaExtracao>("/extraction/failures")
        : null,
      ativa === "pendencias" ? buscarBff<Pendencia>("/pendencias") : null,
    ]);

  return (
    <main className={estilos.pagina}>
      <Cabecalho sessao={sessao} />
      <FaixaIndicadores valores={indicadores(excecoes, pendentes)} />
      <Abas ativa={ativa} />
      {pendencias ? (
        <ListaPendencias resultado={pendencias} />
      ) : falhas ? (
        <Sugestoes
          key={decididas}
          situacao={decididas}
          sugestoes={sugestoesDaAba ?? pendentes}
          falhas={falhas}
          podeDecidir={sessao.papel === "AUDITOR"}
        />
      ) : (
        <ListaExcecoes
          resultado={excecoes}
          podeDecidir={sessao.papel === "AUDITOR"}
        />
      )}
    </main>
  );
}
