import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DecisionActions } from "../app/components/decision-actions";

const refresh = jest.fn();
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fakeFetch = jest.fn();

beforeEach(() => {
  global.fetch = fakeFetch;
});

const answer = (status: number, body: unknown = {}) =>
  fakeFetch.mockResolvedValue({
    status,
    ok: status < 300,
    json: async () => body,
  });

const sentBody = (spy: jest.Mock): unknown =>
  JSON.parse(String((spy.mock.calls[0][1] as RequestInit).body));

describe("DecisionActions", () => {
  it("auditor vê aprovar e rejeitar em aberta, e só reabrir em decidida", () => {
    const { rerender } = render(
      <DecisionActions id={7} status="OPEN" canDecide />,
    );
    expect(screen.getByRole("button", { name: "Aprovar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Rejeitar" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reabrir" })).toBeNull();
    rerender(<DecisionActions id={7} status="REJECTED" canDecide />);
    expect(screen.getByRole("button", { name: "Reabrir" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
  });

  it("status desconhecido não mostra ação de decisão", () => {
    render(<DecisionActions id={7} status="OTHER" canDecide />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Histórico",
    ]);
  });

  it("comentário acima de 500 é recusado antes de enviar", async () => {
    render(<DecisionActions id={7} status="APPROVED" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Reabrir" }));
    const field = screen.getByLabelText(/Comentário/);
    expect(field).toHaveAttribute("maxLength", "500");
    await userEvent.click(field);
    await userEvent.paste("x".repeat(500));
    expect(screen.getByText(/500\/500/)).toBeInTheDocument();
  });

  it("depois de decidir, o foco vai para o histórico e o aviso é anunciado", async () => {
    answer(201);
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Histórico" })).toHaveFocus(),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Decisão registrada.");
  });

  it("404 avisa que o alerta não existe mais e atualiza a lista", async () => {
    answer(404, { message: "exceção não encontrada" });
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("não existe mais"),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("histórico com sessão expirada leva ao login", async () => {
    answer(401);
    render(<DecisionActions id={7} status="OPEN" canDecide={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Histórico" }));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?expired=1"),
    );
  });

  it("gestor vê só o histórico", () => {
    render(<DecisionActions id={7} status="OPEN" canDecide={false} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Histórico",
    ]);
  });

  it("rejeitar exige motivo e comentário antes de enviar e foca o primeiro campo", async () => {
    const spy = fakeFetch;
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    expect(screen.getByLabelText("Motivo")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha o motivo");
    await userEvent.selectOptions(screen.getByLabelText("Motivo"), "OTHER");
    await userEvent.type(screen.getByLabelText(/Comentário/), "curto");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("pelo menos 10");
    expect(spy).not.toHaveBeenCalled();
  });

  it("rejeita com motivo e comentário, envia o status visto e atualiza a lista", async () => {
    const spy = answer(201);
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    await userEvent.selectOptions(
      screen.getByLabelText("Motivo"),
      "ADDENDUM_NOT_RECORDED",
    );
    await userEvent.type(
      screen.getByLabelText(/Comentário/),
      "  aditivo 3 assinado em março  ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(spy.mock.calls[0][0]).toBe("/api/exceptions/7/decisions");
    expect(sentBody(spy)).toEqual({
      action: "REJECT",
      expectedStatus: "OPEN",
      reason: "ADDENDUM_NOT_RECORDED",
      comment: "aditivo 3 assinado em março",
    });
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("aprovar sem comentário envia só ação e status", async () => {
    const spy = answer(201);
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(screen.getByLabelText(/Comentário/)).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    expect(sentBody(spy)).toEqual({
      action: "APPROVE",
      expectedStatus: "OPEN",
    });
  });

  it("409 avisa que o alerta mudou e atualiza a lista", async () => {
    answer(409, { message: "a exceção mudou" });
    render(<DecisionActions id={7} status="APPROVED" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Reabrir" }));
    await userEvent.type(
      screen.getByLabelText(/Comentário/),
      "medição foi recontada",
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Este alerta mudou desde que você abriu",
      ),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("400 mostra a mensagem do servidor", async () => {
    answer(400, { message: ["comentário deve ter até 500 caracteres"] });
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "comentário deve ter até 500 caracteres",
    );
  });

  it("cancelar fecha o formulário e devolve o foco ao botão", async () => {
    render(<DecisionActions id={7} status="OPEN" canDecide />);
    const button = screen.getByRole("button", { name: "Rejeitar" });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Motivo")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("mostra o histórico com motivo e comentário", async () => {
    answer(200, {
      decisions: [
        {
          action: "REJECT",
          reason: "OTHER",
          comment: "valor errado",
          decider: "auditor.sul@trilha.test",
          decidedAt: "2026-12-20T13:00:00.000Z",
        },
      ],
    });
    render(<DecisionActions id={7} status="REJECTED" canDecide={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const list = await screen.findByRole("list", {
      name: "Histórico do alerta 7",
    });
    expect(list).toHaveTextContent(
      "Rejeitada por auditor.sul@trilha.test em 20/12/2026, 10:00:00 · Outro · “valor errado”",
    );
  });
});
