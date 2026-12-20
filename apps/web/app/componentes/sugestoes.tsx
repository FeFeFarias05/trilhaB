"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  formatarData,
  formatarDataHora,
  formatarMoeda,
} from "../../lib/formato";
import type { FalhaExtracao, Resultado, Sugestao } from "../../lib/tipos";
import estilos from "../cockpit.module.css";

type Situacao = "PENDENTE" | "DECIDIDA";
type Acao = "APROVAR" | "REJEITAR" | "REABRIR";

const TIPOS: Record<string, string> = {
  SUSPENSAO: "Suspensão",
  PRORROGACAO: "Prorrogação",
  ENCERRAMENTO_ANTECIPADO: "Encerramento antecipado",
  ADITIVO_FINANCEIRO: "Aditivo de valor",
};

export const MOTIVOS_SUGESTAO: Record<string, string> = {
  DATA_ERRADA: "Data errada",
  TIPO_ERRADO: "Tipo errado",
  NAO_E_EVENTO: "Não é um evento",
  TRECHO_NAO_SUSTENTA: "O trecho não sustenta a sugestão",
  OUTRO: "Outro",
};

const STATUS: Record<string, string> = {
  APROVADO: "Aprovada",
  REJEITADO: "Rejeitada",
};
const ACOES: Record<Acao, string> = {
  APROVAR: "Aprovar",
  REJEITAR: "Rejeitar",
  REABRIR: "Reabrir",
};
const MINIMO = 10;
const MAXIMO = 500;

export function descrever(s: Sugestao): string {
  const tipo = TIPOS[s.tipo] ?? s.tipo;
  if (s.tipo === "SUSPENSAO")
    return `${tipo} de ${formatarData(s.dtInicio)} a ${formatarData(s.dtFim)}`;
  if (s.tipo === "PRORROGACAO") return `${tipo} até ${formatarData(s.dtFim)}`;
  if (s.tipo === "ENCERRAMENTO_ANTECIPADO")
    return `${tipo} em ${formatarData(s.dtFim)}`;
  return `${tipo} de ${formatarMoeda(s.valor)}`;
}

export function origemLegivel(origem: string | null): string {
  if (!origem) return "Origem não registrada";
  return origem.startsWith("mock")
    ? "Leitor de padrões, sem IA"
    : `Gemini (${origem})`;
}

function consequencia(acao: Acao, s: Sugestao): string | null {
  const tipo = (TIPOS[s.tipo] ?? s.tipo).toLowerCase();
  if (acao === "APROVAR")
    return `Aprovar faz a ${tipo} valer no cálculo e refaz a auditoria do contrato ${s.cdContrato}.`;
  if (acao === "REABRIR" && s.status === "APROVADO") {
    return `Reabrir uma sugestão aprovada tira o evento do cálculo e refaz a auditoria do contrato ${s.cdContrato}.`;
  }
  return null;
}

function sucesso(acao: Acao, s: Sugestao): string {
  if (acao === "APROVAR")
    return `Aprovada. A auditoria do ${s.cdContrato} foi refeita.`;
  if (acao === "REJEITAR") return "Rejeitada.";
  return s.status === "APROVADO"
    ? `Reaberta. Ela voltou para Esperando decisão, e a auditoria do ${s.cdContrato} foi refeita.`
    : "Reaberta. Ela voltou para Esperando decisão.";
}

function erroLocal(
  acao: Acao,
  motivo: string,
  comentario: string,
): string | null {
  const tamanho = comentario.trim().length;
  if (acao === "REJEITAR" && !motivo) return "Escolha o motivo da rejeição.";
  if (acao === "REABRIR" && tamanho < MINIMO)
    return `A justificativa precisa ter pelo menos ${MINIMO} caracteres.`;
  if (comentario.length > MAXIMO)
    return `O comentário pode ter até ${MAXIMO} caracteres.`;
  return null;
}

async function enviar(url: string, corpo: unknown): Promise<Response | null> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch {
    return null;
  }
}

function FormularioDecisao({
  sugestao,
  acao,
  aoFechar,
  aoConcluir,
}: {
  sugestao: Sugestao;
  acao: Acao;
  aoFechar: () => void;
  aoConcluir: (mensagem: string) => void;
}) {
  const router = useRouter();
  const base = useId();
  const [motivo, setMotivo] = useState("");
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campoMotivo = useRef<HTMLSelectElement>(null);
  const campoComentario = useRef<HTMLTextAreaElement>(null);
  const aviso = consequencia(acao, sugestao);

  useEffect(
    () =>
      (acao === "REJEITAR" ? campoMotivo : campoComentario).current?.focus(),
    [acao],
  );

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const local = erroLocal(acao, motivo, comentario);
    if (local) {
      setErro(local);
      return;
    }
    setEnviando(true);
    setErro(null);
    const resposta = await enviar(`/api/sugestoes/${sugestao.id}/decisao`, {
      acao,
      ...(acao === "REJEITAR" && { motivo }),
      ...(comentario.trim() && { comentario: comentario.trim() }),
    });
    setEnviando(false);
    if (resposta?.status === 401) router.replace("/login?expirou=1");
    else if (resposta?.status === 201) aoConcluir(sucesso(acao, sugestao));
    else if (resposta?.status === 409)
      aoConcluir(
        "Outra pessoa já decidiu esta sugestão. A lista foi atualizada.",
      );
    else if (resposta?.status === 404)
      aoConcluir("Esta sugestão não existe mais. A lista foi atualizada.");
    else setErro("Não foi possível registrar a decisão. Tente novamente.");
  }

  return (
    <form
      className={estilos.formDecisao}
      onSubmit={confirmar}
      aria-label={`${ACOES[acao]} sugestão ${sugestao.id}`}
      noValidate
    >
      {aviso && <p className={estilos.aviso}>{aviso}</p>}
      {acao === "REJEITAR" && (
        <>
          <label htmlFor={`${base}-motivo`}>Motivo</label>
          <select
            id={`${base}-motivo`}
            ref={campoMotivo}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          >
            <option value="">Escolha…</option>
            {Object.entries(MOTIVOS_SUGESTAO).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor={`${base}-comentario`}>
        {acao === "REABRIR"
          ? `Justificativa (${MINIMO} a ${MAXIMO} caracteres)`
          : "Comentário (opcional)"}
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
        <button type="button" className={estilos.botao} onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function CartaoSugestao({
  sugestao,
  podeDecidir,
  aoConcluir,
}: {
  sugestao: Sugestao;
  podeDecidir: boolean;
  aoConcluir: (mensagem: string) => void;
}) {
  const [acao, setAcao] = useState<Acao | null>(null);
  const origem = useRef<HTMLButtonElement | null>(null);
  const decidida = sugestao.status !== "SUGERIDO";
  const acoes: Acao[] = !podeDecidir
    ? []
    : decidida
      ? ["REABRIR"]
      : ["APROVAR", "REJEITAR"];

  return (
    <li className={estilos.cartaoSugestao}>
      <h3 id={`sugestao-${sugestao.id}`} className={estilos.tituloSugestao}>
        {descrever(sugestao)}
      </h3>
      <p className={estilos.ajuda}>
        Contrato {sugestao.cdContrato} · Regional {sugestao.cdRegional} ·{" "}
        {origemLegivel(sugestao.origemExtracao)}
      </p>
      {sugestao.trechoLiteral && (
        <figure className={estilos.trecho}>
          <blockquote>{sugestao.trechoLiteral}</blockquote>
          {sugestao.nmArquivo && <figcaption>{sugestao.nmArquivo}</figcaption>}
        </figure>
      )}
      {decidida && (
        <p>
          <strong>{STATUS[sugestao.status] ?? sugestao.status}</strong> por{" "}
          {sugestao.decididoPor ?? "usuário removido"}
          {sugestao.dtDecisao && ` em ${formatarDataHora(sugestao.dtDecisao)}`}
          {sugestao.motivoRejeicao &&
            ` · ${MOTIVOS_SUGESTAO[sugestao.motivoRejeicao] ?? sugestao.motivoRejeicao}`}
          {sugestao.comentarioDecisao && ` · “${sugestao.comentarioDecisao}”`}
        </p>
      )}
      {acoes.length > 0 && (
        <div className={estilos.botoesAcao}>
          {acoes.map((a) => (
            <button
              key={a}
              type="button"
              className={estilos.botao}
              aria-expanded={acao === a}
              aria-describedby={`sugestao-${sugestao.id}`}
              onClick={(e) => {
                origem.current = e.currentTarget;
                setAcao(a);
              }}
            >
              {ACOES[a]}
            </button>
          ))}
        </div>
      )}
      {acao && (
        <FormularioDecisao
          key={acao}
          sugestao={sugestao}
          acao={acao}
          aoFechar={() => {
            setAcao(null);
            origem.current?.focus();
          }}
          aoConcluir={(mensagem) => {
            setAcao(null);
            aoConcluir(mensagem);
          }}
        />
      )}
    </li>
  );
}

export function Sugestoes({
  situacao,
  sugestoes,
  falhas,
  podeDecidir,
}: {
  situacao: Situacao;
  sugestoes: Resultado<Sugestao>;
  falhas: Resultado<FalhaExtracao>;
  podeDecidir: boolean;
}) {
  const router = useRouter();
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erroFalha, setErroFalha] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<string | null>(null);
  const regiaoMensagem = useRef<HTMLParagraphElement>(null);

  function concluir(texto: string) {
    setMensagem(texto);
    regiaoMensagem.current?.focus();
    router.refresh();
  }

  async function tentarDeNovo(falha: FalhaExtracao) {
    setErroFalha(null);
    setPedindo(falha.idAnexo);
    const resposta = await enviar(
      `/api/extracao/${falha.idAnexo}/tentar-de-novo`,
      {},
    );
    setPedindo(null);
    if (resposta?.status === 401) router.replace("/login?expirou=1");
    else if (resposta?.ok) {
      concluir(`O documento ${falha.nmArquivo} voltou para a fila de leitura.`);
    } else if (resposta?.status === 409) {
      concluir(
        `Outra pessoa já pediu nova leitura de ${falha.nmArquivo}. A lista foi atualizada.`,
      );
    } else if (resposta?.status === 404) {
      concluir(
        `O documento ${falha.nmArquivo} não existe mais. A lista foi atualizada.`,
      );
    } else
      setErroFalha("Não foi possível pedir uma nova leitura. Tente novamente.");
  }

  const lista = falhas.ok ? falhas.dados : [];

  return (
    <section aria-labelledby="titulo-sugestoes">
      <h2 id="titulo-sugestoes" className={estilos.titulo}>
        Sugestões da IA
      </h2>
      {lista.length > 0 && (
        <div
          role="region"
          aria-label="Documentos com falha"
          className={estilos.faixaFalhas}
        >
          <p>
            <strong>
              {lista.length === 1
                ? "1 documento não pôde ser lido pela IA."
                : `${lista.length} documentos não puderam ser lidos pela IA.`}
            </strong>
          </p>
          <ul>
            {lista.map((f) => (
              <li key={f.idAnexo}>
                {f.nmArquivo} (contrato {f.cdContrato}, {f.tentativas}{" "}
                tentativas){" "}
                {podeDecidir && (
                  <button
                    type="button"
                    className={estilos.botao}
                    aria-label={`Tentar de novo: ${f.nmArquivo}`}
                    disabled={pedindo === f.idAnexo}
                    onClick={() => tentarDeNovo(f)}
                  >
                    Tentar de novo
                  </button>
                )}
              </li>
            ))}
          </ul>
          {erroFalha && (
            <p role="alert" className={estilos.erro}>
              {erroFalha}
            </p>
          )}
        </div>
      )}
      <nav aria-label="Situação das sugestões" className={estilos.abas}>
        <Link
          href="/?aba=sugestoes"
          className={estilos.aba}
          aria-current={situacao === "PENDENTE" ? "page" : undefined}
        >
          Esperando decisão
        </Link>
        <Link
          href="/?aba=sugestoes&situacao=DECIDIDA"
          className={estilos.aba}
          aria-current={situacao === "DECIDIDA" ? "page" : undefined}
        >
          Já decididas
        </Link>
      </nav>
      <p
        role="status"
        ref={regiaoMensagem}
        tabIndex={-1}
        className={estilos.aviso}
      >
        {mensagem}
      </p>
      {!sugestoes.ok ? (
        <p role="alert" className={estilos.erro}>
          Não foi possível carregar as sugestões agora. Tente novamente em
          instantes.
        </p>
      ) : sugestoes.dados.length === 0 ? (
        <p className={estilos.vazio}>
          {situacao === "PENDENTE"
            ? "Nenhuma sugestão esperando decisão."
            : "Nenhuma sugestão decidida ainda."}
        </p>
      ) : (
        <ul className={estilos.listaSugestoes}>
          {sugestoes.dados.map((s) => (
            <CartaoSugestao
              key={s.id}
              sugestao={s}
              podeDecidir={podeDecidir}
              aoConcluir={concluir}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
