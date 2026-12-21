"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import estilos from "../cockpit.module.css";

type Estado = "carregando" | "pronta" | "erro" | "limite";

export function Minuta({ id }: { id: number }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<Estado>("carregando");
  const [copia, setCopia] = useState<
    "Copiar" | "Copiada" | "Não foi possível copiar"
  >("Copiar");

  useEffect(() => {
    const controle = new AbortController();
    (async () => {
      const resposta = await fetch(`/api/excecoes/${id}/minuta`, {
        signal: controle.signal,
      });
      if (resposta.status === 401) {
        router.push("/login?expirou=1");
        return;
      }
      if (resposta.status === 429) {
        setEstado("limite");
        return;
      }
      if (!resposta.ok || !resposta.body) throw new Error();
      const leitor = resposta.body.getReader();
      const decodificador = new TextDecoder();
      for (
        let parte = await leitor.read();
        !parte.done;
        parte = await leitor.read()
      ) {
        const pedaco = decodificador.decode(parte.value, { stream: true });
        setTexto((atual) => atual + pedaco);
      }
      const resto = decodificador.decode();
      if (resto) setTexto((atual) => atual + resto);
      setEstado("pronta");
    })().catch(() => {
      if (!controle.signal.aborted) setEstado("erro");
    });
    return () => controle.abort();
  }, [id, router]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopia("Copiada");
    } catch {
      setCopia("Não foi possível copiar");
    }
  }

  return (
    <section className={estilos.coluna} aria-labelledby="titulo-minuta">
      <h2 id="titulo-minuta">Minuta de notificação</h2>
      <p className={estilos.origem}>
        Gerada por IA a partir do cálculo e da cláusula. Revise antes de enviar.
      </p>
      <div aria-live="polite" aria-busy={estado === "carregando"}>
        {estado === "carregando" && texto === "" && <p>Gerando minuta…</p>}
        {texto && <pre className={estilos.minuta}>{texto}</pre>}
        {estado === "limite" && (
          <p role="alert" className={estilos.erro}>
            Limite de 20 minutas por minuto atingido. Aguarde um minuto e
            recarregue a página.
          </p>
        )}
        {estado === "erro" && (
          <p role="alert" className={estilos.erro}>
            Não foi possível gerar a minuta agora. Recarregue a página para
            tentar de novo.
          </p>
        )}
      </div>
      {estado === "pronta" && (
        <button type="button" className={estilos.botao} onClick={copiar}>
          {copia}
        </button>
      )}
    </section>
  );
}
