import { formatarData, formatarMoeda } from "../../lib/formato";
import type {
  EventoLinhaDoTempo,
  LinhaDoTempo as Dados,
} from "../../lib/tipos";
import estilos from "../cockpit.module.css";

const TIPOS: Record<string, string> = {
  ADITIVO_FINANCEIRO: "Aditivo financeiro",
  PRORROGACAO: "Prorrogação",
  SUSPENSAO: "Suspensão",
  ENCERRAMENTO_ANTECIPADO: "Encerramento antecipado",
};

const periodo = (inicio: string | null, fim: string | null): string =>
  inicio && fim
    ? `de ${formatarData(inicio)} a ${formatarData(fim)}`
    : inicio
      ? `a partir de ${formatarData(inicio)}`
      : fim
        ? `em ${formatarData(fim)}`
        : "sem data";

const descricao = (e: EventoLinhaDoTempo): string =>
  `${TIPOS[e.tipo] ?? e.tipo} ${periodo(e.dtInicio, e.dtFim)}${e.valor ? `, ${formatarMoeda(e.valor)}` : ""}`;

export function resumoVigente(
  dados: Dados,
  competencia: string | null,
): string | null {
  const vigente = dados.vigenteNaCompetencia;
  if (!competencia || !vigente) return null;
  const partes = dados.eventos
    .filter((e) => vigente.idEventosAplicados.includes(e.id))
    .map((e) => descricao(e).toLowerCase());
  if (vigente.precoVigente)
    partes.push(
      `preço unitário ${formatarMoeda(vigente.precoVigente.vlUnitario)}`,
    );
  partes.push(`fim efetivo ${formatarData(vigente.fimEfetivo)}`);
  if (vigente.dataCorte)
    partes.push(`data de corte ${formatarData(vigente.dataCorte)}`);
  return `vigente em ${formatarData(competencia)}: ${partes.join("; ")}`;
}

export function LinhaDoTempo({
  dados,
  competencia,
}: {
  dados: Dados;
  competencia: string | null;
}) {
  const aplicados = dados.vigenteNaCompetencia?.idEventosAplicados ?? [];
  const precoVigente = dados.vigenteNaCompetencia?.precoVigente?.idSeq;
  const resumo = resumoVigente(dados, competencia);
  return (
    <section aria-labelledby="titulo-linha" className={estilos.linhaDoTempo}>
      <h2 id="titulo-linha">Linha do tempo do contrato</h2>
      {resumo ? (
        <p className={estilos.vigente}>
          <strong>{resumo}</strong>
        </p>
      ) : (
        <p>Sem boletim de medição: não há competência para destacar.</p>
      )}
      <ol className={estilos.faixas}>
        <li>Início do contrato em {formatarData(dados.dtInicio)}</li>
        <li>Fim original em {formatarData(dados.dtFimOriginal)}</li>
        {competencia && (
          <li className={estilos.competencia}>
            Competência (execução do serviço) em {formatarData(competencia)}
          </li>
        )}
        {dados.eventos.map((e) => {
          const sugerido = e.status === "SUGERIDO";
          const classes = [
            sugerido ? estilos.sugerido : "",
            aplicados.includes(e.id) && !sugerido ? estilos.aplicado : "",
          ].join(" ");
          return (
            <li key={e.id} className={classes}>
              {descricao(e)}
              {sugerido && " (sugerido, não aprovado)"}
              {e.status === "REJEITADO" && " (rejeitado)"}
              {aplicados.includes(e.id) && " — vale na competência"}
            </li>
          );
        })}
        {dados.precos.map((p) => (
          <li
            key={p.idSeq}
            className={p.idSeq === precoVigente ? estilos.aplicado : ""}
          >
            Preço {formatarMoeda(p.vlUnitario)}{" "}
            {periodo(p.dtInicioVigencia, p.dtFimVigencia)}
            {p.nrAditivoOrigem && ` (${p.nrAditivoOrigem})`}
            {p.idSeq === precoVigente && " — vale na competência"}
          </li>
        ))}
      </ol>
    </section>
  );
}
