import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Suggestions,
  describeSuggestion,
  readableSource,
} from "../app/components/suggestions";
import type { ExtractionFailure, Suggestion } from "../lib/types";

const refresh = jest.fn();
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fakeFetch = jest.fn();

beforeEach(() => {
  global.fetch = fakeFetch;
  fakeFetch.mockReset();
  refresh.mockReset();
});

const answer = (status: number) =>
  fakeFetch.mockResolvedValue({
    status,
    ok: status < 300,
    json: async () => ({}),
  });

const sentBody = (): unknown =>
  JSON.parse(String((fakeFetch.mock.calls[0][1] as RequestInit).body));

const suggestion = (partial: Partial<Suggestion> = {}): Suggestion => ({
  id: 3,
  contractCode: "C-006",
  regionCode: "Nordeste",
  type: "SUSPENSION",
  startDate: "2026-03-10",
  endDate: "2026-03-20",
  amount: null,
  literalExcerpt: "Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.",
  fileName: "termo-c006.pdf",
  extractionSource: "mock: leitor de padrões",
  status: "SUGGESTED",
  decidedBy: null,
  decidedAt: null,
  rejectionReason: null,
  decisionComment: null,
  ...partial,
});

const failure: ExtractionFailure = {
  attachmentId: "GED-C-013-T1",
  contractCode: "C-013",
  regionCode: "Sul",
  fileName: "termo-c013.pdf",
  attempts: 3,
};

const build = (
  data: Suggestion[],
  props: {
    canDecide?: boolean;
    failures?: ExtractionFailure[];
    state?: "PENDING" | "DECIDED";
  } = {},
) =>
  render(
    <Suggestions
      state={props.state ?? "PENDING"}
      suggestions={{ ok: true, data }}
      failures={{ ok: true, data: props.failures ?? [] }}
      canDecide={props.canDecide ?? true}
    />,
  );

describe("Sugestões da IA", () => {
  it("descreve tipo, datas, valor e origem para pessoas", () => {
    expect(describeSuggestion(suggestion())).toBe("Suspensão de 10/03/2026 a 20/03/2026");
    expect(
      describeSuggestion(suggestion({ type: "FINANCIAL_ADDENDUM", amount: "20000.00" })),
    ).toBe("Aditivo de valor de R$ 20.000,00");
    expect(readableSource("mock: leitor de padrões")).toBe(
      "Leitor de padrões, sem IA",
    );
    expect(readableSource("gemini-3.5-flash-lite")).toBe(
      "Gemini (gemini-3.5-flash-lite)",
    );
  });

  it("mostra o trecho literal como citação com o arquivo, e lista vazia com mensagem", () => {
    const { unmount } = build([suggestion()]);
    expect(
      screen.getByText(
        "Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.",
      ).tagName,
    ).toBe("BLOCKQUOTE");
    expect(screen.getByText("termo-c006.pdf")).toBeInTheDocument();
    unmount();
    build([]);
    expect(
      screen.getByText("Nenhuma sugestão esperando decisão."),
    ).toBeInTheDocument();
  });

  it("aprovar pede confirmação com a consequência e avisa que a auditoria foi refeita", async () => {
    build([suggestion()]);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(
      screen.getByText(
        "Aprovar faz a suspensão valer no cálculo e refaz a auditoria do contrato C-006.",
      ),
    ).toBeInTheDocument();
    answer(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Aprovada. A auditoria do C-006 foi refeita.",
      ),
    );
    expect(screen.getByRole("status")).toHaveFocus();
    expect(fakeFetch.mock.calls[0][0]).toBe("/api/suggestions/3/decision");
    expect(sentBody()).toEqual({ action: "APPROVE" });
    expect(refresh).toHaveBeenCalled();
  });

  it("rejeitar exige motivo antes de enviar", async () => {
    build([suggestion()]);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Escolha o motivo da rejeição.",
    );
    expect(fakeFetch).not.toHaveBeenCalled();
    await userEvent.selectOptions(
      screen.getByLabelText("Motivo"),
      "WRONG_DATE",
    );
    answer(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(sentBody()).toEqual({
        action: "REJECT",
        reason: "WRONG_DATE",
      }),
    );
  });

  it("reabrir uma aprovada explica a consequência e exige justificativa", async () => {
    build(
      [
        suggestion({
          status: "APPROVED",
          decidedBy: "auditor.ne@trilha.test",
          decidedAt: "2026-12-20T10:00:00.000Z",
        }),
      ],
      {
        state: "DECIDED",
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
    answer(201);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Reaberta. Ela voltou para Esperando decisão",
      ),
    );
  });

  it("409 avisa que outra pessoa decidiu", async () => {
    build([suggestion()]);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    answer(409);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Outra pessoa já decidiu esta sugestão.",
      ),
    );
  });

  it("gestor vê a lista e as falhas sem botões", () => {
    build([suggestion()], { canDecide: false, failures: [failure] });
    expect(
      screen.getByText("1 documento não pôde ser lido pela IA."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("auditor pede para tentar de novo um documento com falha", async () => {
    build([], {
      failures: [failure, { ...failure, attachmentId: "GED-2", fileName: "outro.pdf" }],
    });
    expect(
      screen.getByText("2 documentos não puderam ser lidos pela IA."),
    ).toBeInTheDocument();
    answer(200);
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo: termo-c013.pdf" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "O documento termo-c013.pdf voltou para a fila de leitura.",
      ),
    );
    expect(fakeFetch.mock.calls[0][0]).toBe(
      "/api/extraction/GED-C-013-T1/retry",
    );
  });

  it("tentar de novo com 409 avisa que outra pessoa já pediu e desabilita durante o envio", async () => {
    build([], { failures: [failure] });
    let release: (r: unknown) => void = () => undefined;
    fakeFetch.mockReturnValue(new Promise((r) => (release = r)));
    const button = screen.getByRole("button", {
      name: "Tentar de novo: termo-c013.pdf",
    });
    await userEvent.click(button);
    expect(button).toBeDisabled();
    release({ status: 409, ok: false, json: async () => ({}) });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Outra pessoa já pediu nova leitura de termo-c013.pdf.",
      ),
    );
    expect(refresh).toHaveBeenCalled();
  });
});
