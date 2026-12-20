import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarWorkspace } from "../../../lib/bff";
import { formatarMoeda } from "../../../lib/formato";
import { COOKIE_TOKEN, lerSessao } from "../../../lib/sessao";
import { AcoesDecisao } from "../../componentes/acoes-decisao";
import { Cabecalho } from "../../componentes/cabecalho";
import { LinhaDoTempo } from "../../componentes/linha-do-tempo";
import { MemoriaDeCalculo } from "../../componentes/memoria-calculo";
import { Minuta } from "../../componentes/minuta";
import { PerguntarContrato } from "../../componentes/perguntar-contrato";
import estilos from "../../cockpit.module.css";

const ID = /^[1-9]\d{0,9}$/;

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
    <main className={estilos.pagina}>
      <Cabecalho sessao={sessao} />
      <p>
        <Link href="/">← Voltar para a lista</Link>
      </p>
      {!workspace ? (
        <p role="alert" className={estilos.erro}>
          Não foi possível carregar o alerta agora. Tente novamente em
          instantes.
        </p>
      ) : (
        <>
          <section
            aria-labelledby="titulo-alerta"
            className={estilos.cabecalhoAlerta}
          >
            <h1 id="titulo-alerta">
              {workspace.excecao.codigo} · contrato{" "}
              {workspace.excecao.cdContrato}
            </h1>
            <p>
              Gravidade {workspace.excecao.gravidade} · status{" "}
              {workspace.excecao.status}
              {workspace.excecao.obsoleta &&
                " (não detectada na última auditoria)"}{" "}
              · cobrado {formatarMoeda(workspace.excecao.valorCobrado)} · devido{" "}
              {formatarMoeda(workspace.excecao.valorDevido)} · diferença{" "}
              {formatarMoeda(workspace.excecao.diferenca)}
            </p>
            <AcoesDecisao
              id={workspace.excecao.id}
              status={workspace.excecao.status}
              podeDecidir={sessao.papel === "AUDITOR"}
            />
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
              {workspace.clausula ? (
                <figure>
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
    </main>
  );
}
