import Link from "next/link";
import { formatarMoeda } from "../../lib/formato";
import { nomeExcecao } from "../../lib/nomes-excecao";
import type { Excecao, Resultado } from "../../lib/tipos";
import estilos from "../cockpit.module.css";

export const GRAVIDADES: Record<string, { texto: string; classe: string }> = {
  ALTA: { texto: "Alta", classe: estilos.alta },
  MEDIA: { texto: "Média", classe: estilos.media },
  BAIXA: { texto: "Baixa", classe: estilos.baixa },
};

export const STATUS: Record<string, string> = {
  ABERTA: "Aberta",
  APROVADA: "Aprovada",
  REJEITADA: "Rejeitada",
};

const SENTIDOS: Record<string, string> = {
  A_MAIOR: "a maior",
  A_MENOR: "a menor",
};

export const diferencaComSentido = (excecao: Excecao): string =>
  excecao.diferenca === null
    ? "—"
    : `${formatarMoeda(excecao.diferenca)}${excecao.sentido ? ` ${SENTIDOS[excecao.sentido] ?? excecao.sentido}` : ""}`;

export function Gravidade({ valor }: { valor: string }) {
  const gravidade = GRAVIDADES[valor];
  return (
    <span className={`${estilos.selo} ${gravidade?.classe ?? ""}`}>
      {gravidade?.texto ?? valor}
    </span>
  );
}

export function ListaExcecoes({
  resultado,
  mostrarRegional = false,
}: {
  resultado: Resultado<Excecao>;
  mostrarRegional?: boolean;
}) {
  if (!resultado.ok) {
    return (
      <p role="alert" className={estilos.erro}>
        Não foi possível carregar as exceções agora. Tente novamente em
        instantes.
      </p>
    );
  }
  if (resultado.dados.length === 0) {
    return (
      <p className={estilos.vazio}>
        Nenhuma exceção encontrada para a sua regional: nenhuma fatura auditada
        diverge do contrato.
      </p>
    );
  }
  return (
    <div
      className={estilos.rolagem}
      role="region"
      aria-label="Lista de exceções"
      tabIndex={0}
    >
      <table
        role="table"
        className={`${estilos.tabela} ${estilos.tabelaCartoes}`}
      >
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Gravidade
            </th>
            <th role="columnheader" scope="col">
              Exceção
            </th>
            <th role="columnheader" scope="col">
              Contrato
            </th>
            {mostrarRegional && (
              <th role="columnheader" scope="col">
                Regional
              </th>
            )}
            <th role="columnheader" scope="col" className={estilos.numero}>
              Diferença
            </th>
            <th role="columnheader" scope="col">
              Status
            </th>
            <th role="columnheader" scope="col">
              <span className={estilos.oculto}>Ação</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {resultado.dados.map((excecao) => (
            <tr key={excecao.id} role="row">
              <td role="cell" data-rotulo="Gravidade">
                <Gravidade valor={excecao.gravidade} />
              </td>
              <td
                role="cell"
                data-rotulo="Exceção"
                className={estilos.nomeExcecao}
              >
                {nomeExcecao(excecao.codigo)}
              </td>
              <td role="cell" data-rotulo="Contrato">
                {excecao.cdContrato}
              </td>
              {mostrarRegional && (
                <td role="cell" data-rotulo="Regional">
                  {excecao.cdRegional}
                </td>
              )}
              <td
                role="cell"
                data-rotulo="Diferença"
                className={estilos.numero}
              >
                {diferencaComSentido(excecao)}
              </td>
              <td role="cell" data-rotulo="Status">
                {STATUS[excecao.status] ?? excecao.status}
                {excecao.obsoleta && (
                  <span className={estilos.obsoleta}>
                    não detectada na última auditoria
                  </span>
                )}
              </td>
              <td role="cell">
                <Link
                  href={`/excecoes/${excecao.id}`}
                  className={estilos.botaoLink}
                  aria-label={`Abrir alerta ${nomeExcecao(excecao.codigo)} do contrato ${excecao.cdContrato}`}
                >
                  Abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
