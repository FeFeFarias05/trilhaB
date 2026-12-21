import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buscarBff } from "../lib/bff";
import { indicadores } from "../lib/indicadores";
import { COOKIE_TOKEN, lerSessao } from "../lib/sessao";
import type { Excecao, FalhaExtracao, Pendencia, Sugestao } from "../lib/tipos";
import { Estrutura } from "./componentes/estrutura";
import { FaixaIndicadores } from "./componentes/faixa-indicadores";
import { ListaExcecoes } from "./componentes/lista-excecoes";
import { ListaPendencias } from "./componentes/lista-pendencias";
import { Sugestoes } from "./componentes/sugestoes";
import estilos from "./cockpit.module.css";

const SECOES = {
  excecoes: {
    titulo: "Exceções",
    ajuda:
      "Divergências entre fatura, medição e contrato encontradas pelo sistema, com cálculo determinístico, sem IA. Abra uma para ver o cálculo, a cláusula e decidir. LPU é a lista de preços unitários do contrato; SLA é o nível de serviço acordado (meta padrão de 98%).",
  },
  pendencias: {
    titulo: "Pendências",
    ajuda:
      "Faturas que o sistema ainda não consegue auditar, por exemplo sem preço vigente na data do serviço. Não viram alerta até serem resolvidas na origem.",
  },
  sugestoes: {
    titulo: "Sugestões da IA",
    ajuda:
      "Eventos que a IA leu nos documentos do contrato (suspensão, prorrogação, encerramento, aditivo). Só passam a valer no cálculo depois que um auditor aprova.",
  },
} as const;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const { aba } = await searchParams;
  return {
    title:
      aba === "pendencias" || aba === "sugestoes"
        ? SECOES[aba].titulo
        : SECOES.excecoes.titulo,
  };
}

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
      buscarBff<Pendencia>("/pendencias"),
    ]);
  const resumo = indicadores(excecoes, pendentes);
  const saudacao = sessao.papel === "AUDITOR" ? "Olá, auditor" : "Olá, gestor";
  const onde = sessao.regional
    ? `Regional ${sessao.regional}`
    : "Todas as regionais";
  const situacaoHoje =
    resumo.abertas === null
      ? "não foi possível contar os alertas agora"
      : `${resumo.abertas} ${resumo.abertas === 1 ? "alerta aberto" : "alertas abertos"}, ${resumo.altas} de gravidade alta`;
  const secao = SECOES[ativa];

  return (
    <Estrutura
      sessao={sessao}
      ativa={ativa}
      contadores={{
        excecoes: resumo.abertas,
        pendencias: pendencias.ok ? pendencias.dados.length : null,
        sugestoes: resumo.sugestoes,
      }}
    >
      <div className={estilos.saudacao}>
        <h1>{saudacao}</h1>
        <p>
          {onde} · {situacaoHoje}
        </p>
      </div>
      <FaixaIndicadores valores={resumo} />
      <section aria-labelledby="titulo-secao" className={estilos.painel}>
        <div className={estilos.topoPainel}>
          <h2 id="titulo-secao">{secao.titulo}</h2>
          <p className={estilos.ajuda}>{secao.ajuda}</p>
        </div>
        {ativa === "pendencias" ? (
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
            mostrarRegional={sessao.papel === "GESTOR"}
          />
        )}
      </section>
    </Estrutura>
  );
}
