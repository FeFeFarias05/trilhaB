import { formatarMoeda } from "../../lib/formato";
import type { Excecao, Resultado } from "../../lib/tipos";
import estilos from "../cockpit.module.css";
import { MemoriaDeCalculo } from "./memoria-calculo";

const GRAVIDADES: Record<string, { texto: string; classe: string }> = {
  ALTA: { texto: "ALTA", classe: estilos.alta },
  MEDIA: { texto: "MÉDIA", classe: estilos.media },
  BAIXA: { texto: "BAIXA", classe: estilos.baixa },
};

const SENTIDOS: Record<string, string> = {
  A_MAIOR: "Cobrado a maior",
  A_MENOR: "Cobrado a menor",
};

export function ListaExcecoes({ resultado }: { resultado: Resultado<Excecao> }) {
  if (!resultado.ok) {
    return (
      <p role="alert" className={estilos.erro}>
        Não foi possível carregar as exceções agora. Tente novamente em instantes.
      </p>
    );
  }
  if (resultado.dados.length === 0) {
    return <p className={estilos.vazio}>Nenhuma exceção encontrada para a sua regional.</p>;
  }
  return (
    <div className={estilos.rolagem} role="region" aria-label="Lista de exceções" tabIndex={0}>
      <table className={estilos.tabela}>
        <thead>
          <tr>
            <th scope="col">Gravidade</th>
            <th scope="col">Código</th>
            <th scope="col">Contrato</th>
            <th scope="col">Regional</th>
            <th scope="col">Valor cobrado</th>
            <th scope="col">Valor devido</th>
            <th scope="col">Diferença</th>
            <th scope="col">Sentido</th>
            <th scope="col">Detalhe</th>
          </tr>
        </thead>
        <tbody>
          {resultado.dados.map((excecao) => {
            const gravidade = GRAVIDADES[excecao.gravidade];
            return (
              <tr key={excecao.id}>
                <td>
                  <span className={`${estilos.selo} ${gravidade?.classe ?? ""}`}>
                    {gravidade?.texto ?? excecao.gravidade}
                  </span>
                </td>
                <td>{excecao.codigo}</td>
                <td>{excecao.cdContrato}</td>
                <td>{excecao.cdRegional}</td>
                <td className={estilos.numero}>{formatarMoeda(excecao.valorCobrado)}</td>
                <td className={estilos.numero}>{formatarMoeda(excecao.valorDevido)}</td>
                <td className={estilos.numero}>{formatarMoeda(excecao.diferenca)}</td>
                <td>{excecao.sentido ? (SENTIDOS[excecao.sentido] ?? excecao.sentido) : "—"}</td>
                <td>
                  <MemoriaDeCalculo memoria={excecao.memoriaCalculo} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
