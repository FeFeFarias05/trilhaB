import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AcoesDecisao } from "../app/componentes/acoes-decisao";

const refresh = jest.fn();
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fetchFalso = jest.fn();

beforeEach(() => {
  global.fetch = fetchFalso;
});

const responder = (status: number, corpo: unknown = {}) =>
  fetchFalso.mockResolvedValue({
    status,
    ok: status < 300,
    json: async () => corpo,
  });

const corpoEnviado = (espiao: jest.Mock): unknown =>
  JSON.parse(String((espiao.mock.calls[0][1] as RequestInit).body));

describe("AcoesDecisao", () => {
  it("auditor vê aprovar e rejeitar em aberta, e só reabrir em decidida", () => {
    const { rerender } = render(
      <AcoesDecisao id={7} status="ABERTA" podeDecidir />,
    );
    expect(screen.getByRole("button", { name: "Aprovar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Rejeitar" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reabrir" })).toBeNull();
    rerender(<AcoesDecisao id={7} status="REJEITADA" podeDecidir />);
    expect(screen.getByRole("button", { name: "Reabrir" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprovar" })).toBeNull();
  });

  it("status desconhecido não mostra ação de decisão", () => {
    render(<AcoesDecisao id={7} status="OUTRO" podeDecidir />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Histórico",
    ]);
  });

  it("comentário acima de 500 é recusado antes de enviar", async () => {
    render(<AcoesDecisao id={7} status="APROVADA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Reabrir" }));
    const campo = screen.getByLabelText(/Comentário/);
    expect(campo).toHaveAttribute("maxLength", "500");
    await userEvent.click(campo);
    await userEvent.paste("x".repeat(500));
    expect(screen.getByText(/500\/500/)).toBeInTheDocument();
  });

  it("depois de decidir, o foco vai para o histórico e o aviso é anunciado", async () => {
    responder(201);
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Histórico" })).toHaveFocus(),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Decisão registrada.");
  });

  it("404 avisa que o alerta não existe mais e atualiza a lista", async () => {
    responder(404, { message: "exceção não encontrada" });
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("não existe mais"),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("histórico com sessão expirada leva ao login", async () => {
    responder(401);
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Histórico" }));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?expirou=1"),
    );
  });

  it("gestor vê só o histórico", () => {
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir={false} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Histórico",
    ]);
  });

  it("rejeitar exige motivo e comentário antes de enviar e foca o primeiro campo", async () => {
    const espiao = fetchFalso;
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    expect(screen.getByLabelText("Motivo")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha o motivo");
    await userEvent.selectOptions(screen.getByLabelText("Motivo"), "OUTRO");
    await userEvent.type(screen.getByLabelText(/Comentário/), "curto");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("pelo menos 10");
    expect(espiao).not.toHaveBeenCalled();
  });

  it("rejeita com motivo e comentário, envia o status visto e atualiza a lista", async () => {
    const espiao = responder(201);
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    await userEvent.selectOptions(
      screen.getByLabelText("Motivo"),
      "ADITIVO_NAO_REGISTRADO",
    );
    await userEvent.type(
      screen.getByLabelText(/Comentário/),
      "  aditivo 3 assinado em março  ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(espiao.mock.calls[0][0]).toBe("/api/excecoes/7/decisoes");
    expect(corpoEnviado(espiao)).toEqual({
      acao: "REJEITAR",
      statusEsperado: "ABERTA",
      motivo: "ADITIVO_NAO_REGISTRADO",
      comentario: "aditivo 3 assinado em março",
    });
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("aprovar sem comentário envia só ação e status", async () => {
    const espiao = responder(201);
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(screen.getByLabelText(/Comentário/)).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(espiao).toHaveBeenCalled());
    expect(corpoEnviado(espiao)).toEqual({
      acao: "APROVAR",
      statusEsperado: "ABERTA",
    });
  });

  it("409 avisa que o alerta mudou e atualiza a lista", async () => {
    responder(409, { message: "a exceção mudou" });
    render(<AcoesDecisao id={7} status="APROVADA" podeDecidir />);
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
    responder(400, { message: ["comentário deve ter até 500 caracteres"] });
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "comentário deve ter até 500 caracteres",
    );
  });

  it("cancelar fecha o formulário e devolve o foco ao botão", async () => {
    render(<AcoesDecisao id={7} status="ABERTA" podeDecidir />);
    const botao = screen.getByRole("button", { name: "Rejeitar" });
    await userEvent.click(botao);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Motivo")).toBeNull();
    expect(botao).toHaveFocus();
  });

  it("mostra o histórico com motivo e comentário", async () => {
    responder(200, {
      decisoes: [
        {
          acao: "REJEITAR",
          motivo: "OUTRO",
          comentario: "valor errado",
          decisor: "auditor.sul@trilha.test",
          dtDecisao: "2026-12-20T13:00:00.000Z",
        },
      ],
    });
    render(<AcoesDecisao id={7} status="REJEITADA" podeDecidir={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const lista = await screen.findByRole("list", {
      name: "Histórico do alerta 7",
    });
    expect(lista).toHaveTextContent(
      "Rejeitada por auditor.sul@trilha.test em 20/12/2026, 10:00:00 · Outro · “valor errado”",
    );
  });
});
