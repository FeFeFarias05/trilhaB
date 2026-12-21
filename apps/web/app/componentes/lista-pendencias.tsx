import type { Pendencia, Resultado } from "../../lib/tipos";
import estilos from "../cockpit.module.css";

const MOTIVOS: Record<string, string> = {
  SEM_PRECO_VIGENTE: "Sem preço vigente na data de execução do serviço",
};

export function ListaPendencias({
  resultado,
}: {
  resultado: Resultado<Pendencia>;
}) {
  if (!resultado.ok) {
    return (
      <p role="alert" className={estilos.erro}>
        Não foi possível carregar as pendências agora. Tente novamente em
        instantes.
      </p>
    );
  }
  if (resultado.dados.length === 0) {
    return (
      <p className={estilos.vazio}>
        Nenhuma pendência na sua regional: todas as faturas têm boletim e preço
        vigente para serem auditadas.
      </p>
    );
  }
  return (
    <div
      className={estilos.rolagem}
      role="region"
      aria-label="Lista de pendências"
      tabIndex={0}
    >
      <table className={estilos.tabela}>
        <thead>
          <tr>
            <th scope="col">Contrato</th>
            <th scope="col">Regional</th>
            <th scope="col">Documento</th>
            <th scope="col">Motivo</th>
          </tr>
        </thead>
        <tbody>
          {resultado.dados.map((pendencia) => (
            <tr key={pendencia.id}>
              <td>{pendencia.cdContrato}</td>
              <td>{pendencia.cdRegional}</td>
              <td>{pendencia.nrDocMiro}</td>
              <td>{MOTIVOS[pendencia.motivo] ?? pendencia.motivo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
