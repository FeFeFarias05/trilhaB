"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatarDataHora } from "../../lib/formato";
import type { Decisao } from "../../lib/tipos";
import estilos from "../cockpit.module.css";

type Acao = "APROVAR" | "REJEITAR" | "REABRIR";

export const MOTIVOS: Record<string, string> = {
  PRECO_NEGOCIADO_FORA_DA_LPU: "Preço negociado fora da LPU",
  MEDICAO_CORRIGIDA_EM_CAMPO: "Medição corrigida em campo",
  ADITIVO_NAO_REGISTRADO: "Aditivo não registrado",
  ERRO_DE_CADASTRO_NA_ORIGEM: "Erro de cadastro na origem",
  OUTRO: "Outro",
};

const ACOES: Record<Acao, string> = {
  APROVAR: "Aprovar",
  REJEITAR: "Rejeitar",
  REABRIR: "Reabrir",
};
const NOMES_HISTORICO: Record<string, string> = {
  APROVAR: "Aprovada",
  REJEITAR: "Rejeitada",
  REABRIR: "Reaberta",
};
const MINIMO = 10;
const MAXIMO = 500;

function erroLocal(
  acao: Acao,
  motivo: string,
  comentario: string,
): string | null {
  const tamanho = comentario.trim().length;
  if (acao === "REJEITAR" && !motivo) return "Escolha o motivo da rejeição.";
  if (acao !== "APROVAR" && tamanho < MINIMO)
    return `O comentário precisa ter pelo menos ${MINIMO} caracteres.`;
  if (comentario.length > MAXIMO)
    return `O comentário pode ter até ${MAXIMO} caracteres.`;
  return null;
}

async function mensagemDe(resposta: Response): Promise<string> {
  const corpo: unknown = await resposta.json().catch(() => null);
  const { message, mensagem } = (corpo ?? {}) as {
    message?: unknown;
    mensagem?: unknown;
  };
  const texto = Array.isArray(message)
    ? message.join("; ")
    : (message ?? mensagem);
  return typeof texto === "string" && texto
    ? texto
    : "Não foi possível registrar a decisão.";
}

export function AcoesDecisao({
  id,
  status,
  podeDecidir,
}: {
  id: number;
  status: string;
  podeDecidir: boolean;
}) {
  const router = useRouter();
  const base = useId();
  const [acao, setAcao] = useState<Acao | null>(null);
  const [motivo, setMotivo] = useState("");
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [historico, setHistorico] = useState<Decisao[] | null>(null);
  const [erroHistorico, setErroHistorico] = useState(false);
  const campoMotivo = useRef<HTMLSelectElement>(null);
  const campoComentario = useRef<HTMLTextAreaElement>(null);
  const origem = useRef<HTMLButtonElement | null>(null);
  const botaoHistorico = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (acao === "REJEITAR") campoMotivo.current?.focus();
    else if (acao) campoComentario.current?.focus();
  }, [acao]);

  const acoes: Acao[] = !podeDecidir
    ? []
    : status === "ABERTA"
      ? ["APROVAR", "REJEITAR"]
      : status === "APROVADA" || status === "REJEITADA"
        ? ["REABRIR"]
        : [];

  function concluir(mensagem: string | null) {
    setAcao(null);
    setHistorico(null);
    setAviso(mensagem);
    botaoHistorico.current?.focus();
    router.refresh();
  }

  function abrir(nova: Acao, botao: HTMLButtonElement) {
    origem.current = botao;
    setAcao(nova);
    setMotivo("");
    setComentario("");
    setErro(null);
    setAviso(null);
  }

  function fechar() {
    setAcao(null);
    origem.current?.focus();
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!acao) return;
    const local = erroLocal(acao, motivo, comentario);
    if (local) {
      setErro(local);
      return;
    }
    setEnviando(true);
    setErro(null);
    const corpo = {
      acao,
      statusEsperado: status,
      ...(acao === "REJEITAR" && { motivo }),
      ...(comentario.trim() && { comentario: comentario.trim() }),
    };
    try {
      const resposta = await fetch(`/api/excecoes/${id}/decisoes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corpo),
      });
      if (resposta.status === 201) {
        concluir("Decisão registrada.");
      } else if (resposta.status === 409) {
        concluir(
          "Este alerta mudou desde que você abriu. A lista foi atualizada.",
        );
      } else if (resposta.status === 404) {
        concluir("Este alerta não existe mais. A lista foi atualizada.");
      } else if (resposta.status === 401) {
        router.replace("/login?expirou=1");
      } else {
        setErro(await mensagemDe(resposta));
      }
    } catch {
      setErro("Não foi possível registrar a decisão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function alternarHistorico() {
    if (historico) {
      setHistorico(null);
      return;
    }
    setErroHistorico(false);
    try {
      const resposta = await fetch(`/api/excecoes/${id}/decisoes`);
      if (resposta.status === 401) {
        router.replace("/login?expirou=1");
        return;
      }
      const corpo = (await resposta.json()) as { decisoes?: Decisao[] };
      if (!resposta.ok || !Array.isArray(corpo.decisoes)) throw new Error();
      setHistorico(corpo.decisoes);
    } catch {
      setErroHistorico(true);
    }
  }

  return (
    <div className={estilos.acoes}>
      <div className={estilos.botoesAcao}>
        {acoes.map((a) => (
          <button
            key={a}
            type="button"
            className={estilos.botao}
            aria-expanded={acao === a}
            onClick={(e) => abrir(a, e.currentTarget)}
          >
            {ACOES[a]}
          </button>
        ))}
        <button
          ref={botaoHistorico}
          type="button"
          className={estilos.botao}
          aria-expanded={historico !== null}
          onClick={alternarHistorico}
        >
          Histórico
        </button>
      </div>
      <p role="status" className={estilos.aviso}>
        {aviso}
      </p>
      {acao && (
        <form
          className={estilos.formDecisao}
          onSubmit={enviar}
          aria-label={`${ACOES[acao]} alerta ${id}`}
          noValidate
        >
          {acao === "REJEITAR" && (
            <>
              <label htmlFor={`${base}-motivo`}>Motivo</label>
              <select
                id={`${base}-motivo`}
                ref={campoMotivo}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
              >
                <option value="">Escolha…</option>
                {Object.entries(MOTIVOS).map(([valor, texto]) => (
                  <option key={valor} value={valor}>
                    {texto}
                  </option>
                ))}
              </select>
            </>
          )}
          <label htmlFor={`${base}-comentario`}>
            Comentário{" "}
            {acao === "APROVAR"
              ? "(opcional)"
              : `(${MINIMO} a ${MAXIMO} caracteres)`}
          </label>
          <textarea
            id={`${base}-comentario`}
            ref={campoComentario}
            value={comentario}
            maxLength={MAXIMO}
            rows={3}
            aria-describedby={`${base}-ajuda`}
            onChange={(e) => setComentario(e.target.value)}
          />
          <p id={`${base}-ajuda`} className={estilos.ajuda}>
            {comentario.length}/{MAXIMO}. Não escreva dados pessoais (CPF, nome,
            telefone, e-mail).
          </p>
          {erro && (
            <p role="alert" className={estilos.erro}>
              {erro}
            </p>
          )}
          <div className={estilos.botoesAcao}>
            <button type="submit" className={estilos.botao} disabled={enviando}>
              Confirmar
            </button>
            <button type="button" className={estilos.botao} onClick={fechar}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {erroHistorico && (
        <p role="alert" className={estilos.erro}>
          Não foi possível carregar o histórico.
        </p>
      )}
      {historico && (
        <ol
          className={estilos.historico}
          aria-label={`Histórico do alerta ${id}`}
        >
          {historico.length === 0 && <li>Nenhuma decisão registrada.</li>}
          {historico.map((d, i) => (
            <li key={i}>
              <strong>{NOMES_HISTORICO[d.acao] ?? d.acao}</strong> por{" "}
              {d.decisor ?? "usuário removido"} em{" "}
              {formatarDataHora(d.dtDecisao)}
              {d.motivo && <> · {MOTIVOS[d.motivo] ?? d.motivo}</>}
              {d.comentario && <> · “{d.comentario}”</>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
