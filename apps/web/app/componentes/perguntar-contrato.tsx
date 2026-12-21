"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import estilos from "../cockpit.module.css";

const MINIMO = 3;
const MAXIMO = 500;

const ERROS: Record<number, string> = {
  400: "A pergunta precisa ter de 3 a 500 caracteres.",
  404: "Contrato não encontrado.",
  429: "Limite de 20 perguntas por minuto atingido. Aguarde um minuto.",
};

const PERGUNTAS_PRONTAS = [
  "Qual é o saldo disponível do contrato?",
  "Até quando o contrato vale?",
  "Quais aditivos foram aprovados?",
];

export function PerguntarContrato({ cdContrato }: { cdContrato: string }) {
  const router = useRouter();
  const [pergunta, setPergunta] = useState("");
  const [resposta, setResposta] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const controle = useRef<AbortController | null>(null);

  useEffect(() => () => controle.current?.abort(), []);

  const tamanho = pergunta.trim().length;
  const valida = tamanho >= MINIMO && tamanho <= MAXIMO;

  async function perguntar(evento: FormEvent) {
    evento.preventDefault();
    if (!valida || enviando) return;
    const atual = new AbortController();
    controle.current = atual;
    setEnviando(true);
    setErro(null);
    setResposta("");
    try {
      const res = await fetch(`/api/contratos/${cdContrato}/perguntar`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: pergunta.trim() }),
        signal: atual.signal,
      });
      if (res.status === 401) {
        router.push("/login?expirou=1");
        return;
      }
      if (!res.ok || !res.body) {
        setErro(
          ERROS[res.status] ??
            "O assistente não está disponível agora. Tente de novo em instantes.",
        );
        return;
      }
      const leitor = res.body.getReader();
      const decodificador = new TextDecoder();
      for (
        let parte = await leitor.read();
        !parte.done;
        parte = await leitor.read()
      ) {
        const pedaco = decodificador.decode(parte.value, { stream: true });
        setResposta((anterior) => anterior + pedaco);
      }
      const resto = decodificador.decode();
      if (resto) setResposta((anterior) => anterior + resto);
    } catch {
      if (!atual.signal.aborted)
        setErro("A resposta foi interrompida. Tente de novo.");
    } finally {
      setEnviando(false);
      controle.current = null;
    }
  }

  return (
    <section className={estilos.assistente} aria-labelledby="titulo-assistente">
      <h2 id="titulo-assistente">Perguntar sobre o contrato {cdContrato}</h2>
      <p className={estilos.origem}>
        Respostas geradas por IA só com os dados deste contrato, citando a
        origem de cada informação.
      </p>
      <div className={estilos.sugestoesPergunta}>
        <span id="perguntas-prontas" className={estilos.ajuda}>
          Perguntas prontas:
        </span>
        <ul aria-labelledby="perguntas-prontas">
          {PERGUNTAS_PRONTAS.map((texto) => (
            <li key={texto}>
              <button
                type="button"
                className={estilos.pilula}
                onClick={() => setPergunta(texto)}
              >
                {texto}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={perguntar} className={estilos.formDecisao}>
        <label htmlFor="pergunta-contrato">Sua pergunta</label>
        <textarea
          id="pergunta-contrato"
          value={pergunta}
          maxLength={MAXIMO}
          rows={3}
          aria-describedby="contador-pergunta"
          onChange={(e) => setPergunta(e.target.value)}
        />
        <p id="contador-pergunta">{`${tamanho} de ${MAXIMO} caracteres`}</p>
        <div>
          <button
            type="submit"
            className={estilos.botao}
            disabled={!valida || enviando}
          >
            Perguntar
          </button>
          {enviando && (
            <button
              type="button"
              className={estilos.botao}
              onClick={() => controle.current?.abort()}
            >
              Parar
            </button>
          )}
        </div>
      </form>
      <div aria-live="polite" aria-busy={enviando}>
        {resposta && <pre className={estilos.minuta}>{resposta}</pre>}
      </div>
      {erro && (
        <p role="alert" className={estilos.erro}>
          {erro}
        </p>
      )}
    </section>
  );
}
