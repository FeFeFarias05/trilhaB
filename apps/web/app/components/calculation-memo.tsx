import type { MemoriaCalculo } from "../../lib/tipos";
import estilos from "../cockpit.module.css";

function ehMemoria(valor: unknown): valor is MemoriaCalculo {
  if (typeof valor !== "object" || valor === null) return false;
  const { regra, entradas, passos, resultado } = valor as Record<
    string,
    unknown
  >;
  return (
    typeof regra === "string" &&
    typeof resultado === "string" &&
    typeof entradas === "object" &&
    entradas !== null &&
    Array.isArray(passos)
  );
}

export function MemoriaDeCalculo({
  memoria,
  aberta = false,
}: {
  memoria: unknown;
  aberta?: boolean;
}) {
  return (
    <details className={estilos.memoria} open={aberta}>
      <summary>Memória de cálculo</summary>
      {ehMemoria(memoria) ? (
        <>
          <p>
            <strong>Regra:</strong> <span>{memoria.regra}</span>
          </p>
          <dl aria-label="Entradas">
            {Object.entries(memoria.entradas).map(([nome, valor]) => (
              <div key={nome} className={estilos.par}>
                <dt>{nome}</dt>
                <dd>{String(valor)}</dd>
              </div>
            ))}
          </dl>
          <ol aria-label="Passos">
            {memoria.passos.map((passo, indice) => (
              <li key={indice}>{String(passo)}</li>
            ))}
          </ol>
          <p>
            <strong>Resultado:</strong> <span>{memoria.resultado}</span>
          </p>
        </>
      ) : (
        <p>Memória de cálculo indisponível.</p>
      )}
    </details>
  );
}
