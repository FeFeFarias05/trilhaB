import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarWorkspace } from "../../../lib/bff";
import { formatarMoeda } from "../../../lib/formato";
import { nomeExcecao } from "../../../lib/nomes-excecao";
import { COOKIE_TOKEN, lerSessao } from "../../../lib/sessao";
import { AcoesDecisao } from "../../componentes/acoes-decisao";
import { Estrutura } from "../../componentes/estrutura";
import { Icone } from "../../componentes/icone";
import {
  diferencaComSentido,
  Gravidade,
  STATUS,
} from "../../componentes/lista-excecoes";
import { LinhaDoTempo } from "../../componentes/linha-do-tempo";
import { MemoriaDeCalculo } from "../../componentes/memoria-calculo";
import { Minuta } from "../../componentes/minuta";
import { PerguntarContrato } from "../../componentes/perguntar-contrato";
import estilos from "../../cockpit.module.css";

const ID = /^[1-9]\d{0,9}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = ID.test(id) ? await buscarWorkspace(id) : null;
  return {
    title: workspace
      ? `${nomeExcecao(workspace.excecao.codigo)} · ${workspace.excecao.cdContrato}`
      : "Alerta",
  };
}

export default async function PaginaExcecao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  const sessao = token ? lerSessao(token) : null;
  if (!sessao) redirect("/login?expirou=1");
  const workspace = await buscarWorkspace(id);

  return (
    <Estrutura sessao={sessao} ativa="excecoes">
      <Link href="/" className={estilos.voltar}>
        <Icone nome="voltar" />
        Voltar para as exceções
      </Link>
      {!workspace ? (
        <p role="alert" className={estilos.erro}>
          Não foi possível carregar o alerta agora. Tente novamente em
          instantes.
        </p>
      ) : (
        <>
          <section
            aria-labelledby="titulo-alerta"
            className={`${estilos.painel} ${estilos.cabecalhoAlerta}`}
          >
            <div className={estilos.selos}>
              <Gravidade valor={workspace.excecao.gravidade} />
              <span className={estilos.seloNeutro}>
                {STATUS[workspace.excecao.status] ?? workspace.excecao.status}
              </span>
              <span className={estilos.seloNeutro}>
                Contrato {workspace.excecao.cdContrato}
              </span>
            </div>
            <h1 id="titulo-alerta">{nomeExcecao(workspace.excecao.codigo)}</h1>
            {workspace.excecao.obsoleta && (
              <p className={estilos.ajuda}>
                Não detectada na última auditoria.
              </p>
            )}
            <dl className={estilos.valoresAlerta}>
              <div>
                <dt>Valor cobrado</dt>
                <dd>{formatarMoeda(workspace.excecao.valorCobrado)}</dd>
              </div>
              <div>
                <dt>Valor devido</dt>
                <dd>{formatarMoeda(workspace.excecao.valorDevido)}</dd>
              </div>
              <div>
                <dt>Diferença</dt>
                <dd>{diferencaComSentido(workspace.excecao)}</dd>
              </div>
            </dl>
            <div className={estilos.decisao}>
              <h2>Decisão do auditor</h2>
              <AcoesDecisao
                id={workspace.excecao.id}
                status={workspace.excecao.status}
                podeDecidir={sessao.papel === "AUDITOR"}
              />
            </div>
          </section>
          <LinhaDoTempo
            dados={workspace.linhaDoTempo}
            competencia={workspace.competencia}
          />
          <div className={estilos.colunas}>
            <section
              className={estilos.coluna}
              aria-labelledby="titulo-memoria"
            >
              <h2 id="titulo-memoria">Memória de cálculo</h2>
              <p className={estilos.origem}>
                Calculado pelo sistema a partir das tabelas de origem, sem IA.
              </p>
              <MemoriaDeCalculo
                memoria={workspace.excecao.memoriaCalculo}
                aberta
              />
            </section>
            <section
              className={estilos.coluna}
              aria-labelledby="titulo-clausula"
            >
              <h2 id="titulo-clausula">Cláusula</h2>
              <p className={estilos.origem}>
                Texto literal do documento do contrato.
              </p>
              {workspace.clausula ? (
                <figure className={estilos.figura}>
                  <blockquote className={estilos.clausula}>
                    {workspace.clausula.texto}
                  </blockquote>
                  {workspace.clausula.nmArquivo && (
                    <figcaption>
                      Fonte: {workspace.clausula.nmArquivo}
                    </figcaption>
                  )}
                </figure>
              ) : (
                <p>
                  Sem cláusula: {workspace.semClausula ?? "não identificada"}.
                </p>
              )}
            </section>
            <Minuta id={workspace.excecao.id} />
          </div>
          <PerguntarContrato cdContrato={workspace.excecao.cdContrato} />
        </>
      )}
    </Estrutura>
  );
}
