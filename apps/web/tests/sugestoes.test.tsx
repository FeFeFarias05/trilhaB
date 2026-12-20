import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Sugestoes,
  descrever,
  origemLegivel,
} from "../app/componentes/sugestoes";
import type { FalhaExtracao, Sugestao } from "../lib/tipos";

const refresh = jest.fn();
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fetchFalso = jest.fn();

beforeEach(() => {
  global.fetch = fetchFalso;
  fetchFalso.mockReset();
  refresh.mockReset();
});

const responder = (status: number) =>
  fetchFalso.mockResolvedValue({
    status,
    ok: status < 300,
    json: async () => ({}),
  });

const corpoEnviado = (): unknown =>
  JSON.parse(String((fetchFalso.mock.calls[0][1] as RequestInit).body));

const sugestao = (parcial: Partial<Sugestao> = {}): Sugestao => ({
  id: 3,
  cdContrato: "C-006",
  cdRegional: "Nordeste",
  tipo: "SUSPENSAO",
  dtInicio: "2026-03-10",
  dtFim: "2026-03-20",
  valor: null,
  trechoLiteral: "Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.",
  nmArquivo: "termo-c006.pdf",
  origemExtracao: "mock: leitor de padrões",
  status: "SUGERIDO",
  decididoPor: null,
  dtDecisao: null,
  motivoRejeicao: null,
  comentarioDecisao: null,
  ...parcial,
});

const falha: FalhaExtracao = {
  idAnexo: "GED-C-013-T1",
  cdContrato: "C-013",
  cdRegional: "Sul",
  nmArquivo: "termo-c013.pdf",
  tentativas: 3,
};

const montar = (
  dados: Sugestao[],
  props: {
    podeDecidir?: boolean;
    falhas?: FalhaExtracao[];
    situacao?: "PENDENTE" | "DECIDIDA";
  } = {},
) =>
  render(
    <Sugestoes
      situacao={props.situacao ?? "PENDENTE"}
      sugestoes={{ ok: true, dados }}
      falhas={{ ok: true, dados: props.falhas ?? [] }}
      podeDecidir={props.podeDecidir ?? true}
    />,
  );

describe("Sugestões da IA", () => {
  it("descreve tipo, datas, valor e origem para pessoas", () => {
    expect(descrever(sugestao())).toBe("Suspensão de 10/03/2026 a 20/03/2026");
    expect(
      descrever(sugestao({ tipo: "ADITIVO_FINANCEIRO", valor: "20000.00" })),
    ).toBe("Aditivo de valor de R$ 20.000,00");
    expect(origemLegivel("mock: leitor de padrões")).toBe(
      "Leitor de padrões, sem IA",
    );
    expect(origemLegivel("gemini-3.5-flash-lite")).toBe(
      "Gemini (gemini-3.5-flash-lite)",
    );
  });

  it("mostra o trecho literal como citação com o arquivo, e lista vazia com mensagem", () => {
    const { unmount } = montar([sugestao()]);
    expect(
      screen.getByText(
        "Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.",
      ).tagName,
    ).toBe("BLOCKQUOTE");
    expect(screen.getByText("termo-c006.pdf")).toBeInTheDocument();
    unmount();
    montar([]);
    expect(
      screen.getByText("Nenhuma sugestão esperando decisão."),
    ).toBeInTheDocument();
  });

  it("aprovar pede confirmação com a consequência e avisa que a auditoria foi refeita", async () => {
    montar([sugestao()]);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(
      screen.getByText(
        "Aprovar faz a suspensão valer no cálculo e refaz a auditoria do contrato C-006.",
      ),
    ).toBeInTheDocument();
    responder(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Aprovada. A auditoria do C-006 foi refeita.",
      ),
    );
    expect(screen.getByRole("status")).toHaveFocus();
    expect(fetchFalso.mock.calls[0][0]).toBe("/api/sugestoes/3/decisao");
    expect(corpoEnviado()).toEqual({ acao: "APROVAR" });
    expect(refresh).toHaveBeenCalled();
  });

  it("rejeitar exige motivo antes de enviar", async () => {
    montar([sugestao()]);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Escolha o motivo da rejeição.",
    );
    expect(fetchFalso).not.toHaveBeenCalled();
    await userEvent.selectOptions(
      screen.getByLabelText("Motivo"),
      "DATA_ERRADA",
    );
    responder(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(corpoEnviado()).toEqual({
        acao: "REJEITAR",
        motivo: "DATA_ERRADA",
      }),
    );
  });

  it("reabrir uma aprovada explica a consequência e exige justificativa", async () => {
    montar(
      [
        sugestao({
          status: "APROVADO",
          decididoPor: "auditor.ne@trilha.test",
          dtDecisao: "2026-12-20T10:00:00.000Z",
        }),
      ],
      {
        situacao: "DECIDIDA",
      },
    );
    expect(screen.getByText("Aprovada").closest("p")).toHaveTextContent(
      "por auditor.ne@trilha.test",
    );
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reabrir" }));
    expect(
      screen.getByText(
        /tira o evento do cálculo e refaz a auditoria do contrato C-006/,
      ),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Justificativa/), "curta");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "pelo menos 10 caracteres",
    );
    await userEvent.type(
      screen.getByLabelText(/Justificativa/),
      " demais, aprovei errado",
    );
    responder(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Reaberta. Ela voltou para Esperando decisão",
      ),
    );
  });

  it("409 avisa que outra pessoa decidiu", async () => {
    montar([sugestao()]);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    responder(409);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Outra pessoa já decidiu esta sugestão.",
      ),
    );
  });

  it("gestor vê a lista e as falhas sem botões", () => {
    montar([sugestao()], { podeDecidir: false, falhas: [falha] });
    expect(
      screen.getByText("1 documento não pôde ser lido pela IA."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("auditor pede para tentar de novo um documento com falha", async () => {
    montar([], {
      falhas: [falha, { ...falha, idAnexo: "GED-2", nmArquivo: "outro.pdf" }],
    });
    expect(
      screen.getByText("2 documentos não puderam ser lidos pela IA."),
    ).toBeInTheDocument();
    responder(200);
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo: termo-c013.pdf" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "O documento termo-c013.pdf voltou para a fila de leitura.",
      ),
    );
    expect(fetchFalso.mock.calls[0][0]).toBe(
      "/api/extracao/GED-C-013-T1/tentar-de-novo",
    );
  });

  it("tentar de novo com 409 avisa que outra pessoa já pediu e desabilita durante o envio", async () => {
    montar([], { falhas: [falha] });
    let liberar: (r: unknown) => void = () => undefined;
    fetchFalso.mockReturnValue(new Promise((r) => (liberar = r)));
    const botao = screen.getByRole("button", {
      name: "Tentar de novo: termo-c013.pdf",
    });
    await userEvent.click(botao);
    expect(botao).toBeDisabled();
    liberar({ status: 409, ok: false, json: async () => ({}) });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Outra pessoa já pediu nova leitura de termo-c013.pdf.",
      ),
    );
    expect(refresh).toHaveBeenCalled();
  });
});
