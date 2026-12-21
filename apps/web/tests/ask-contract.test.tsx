import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  TextDecoder as DecodificadorNode,
  TextEncoder as CodificadorNode,
} from "node:util";
import { axe } from "jest-axe";
import { PerguntarContrato } from "../app/componentes/perguntar-contrato";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

Object.assign(globalThis, { TextDecoder: DecodificadorNode });

const corpoEmPedacos = (pedacos: string[]) => {
  const fila = pedacos.map((p) => new CodificadorNode().encode(p));
  return {
    getReader: () => ({
      read: async () => {
        const value = fila.shift();
        return value
          ? { done: false, value }
          : { done: true, value: undefined };
      },
    }),
  };
};

describe("PerguntarContrato", () => {
  it("pergunta pronta preenche o campo e o bloco não tem violações", async () => {
    const usuario = userEvent.setup();
    const { container } = render(<PerguntarContrato cdContrato="C-006" />);
    await usuario.click(
      screen.getByRole("button", { name: "Até quando o contrato vale?" }),
    );
    expect(screen.getByLabelText("Sua pergunta")).toHaveValue(
      "Até quando o contrato vale?",
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("envia a pergunta e mostra a resposta conforme chega", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      body: corpoEmPedacos(["Resposta gerada ", "por IA (saldo)"]),
    });
    render(<PerguntarContrato cdContrato="C-002" />);
    const botao = screen.getByRole("button", { name: "Perguntar" });
    expect(botao).toBeDisabled();
    await userEvent.type(
      screen.getByLabelText("Sua pergunta"),
      "  Qual o saldo?  ",
    );
    expect(screen.getByText("13 de 500 caracteres")).toBeInTheDocument();
    await userEvent.click(botao);
    expect(
      await screen.findByText("Resposta gerada por IA (saldo)"),
    ).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/contratos/C-002/perguntar",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ question: "Qual o saldo?" }),
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Perguntar" })).toBeEnabled(),
    );
  });

  it.each([
    [429, "Limite de 20 perguntas por minuto"],
    [502, "não está disponível agora"],
  ])("erro %i aparece como alerta", async (status, texto) => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status, ok: false, body: null });
    render(<PerguntarContrato cdContrato="C-002" />);
    await userEvent.type(
      screen.getByLabelText("Sua pergunta"),
      "Qual o saldo?",
    );
    await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(texto);
  });

  it("401 manda para o login", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 401, ok: false, body: null });
    render(<PerguntarContrato cdContrato="C-002" />);
    await userEvent.type(
      screen.getByLabelText("Sua pergunta"),
      "Qual o saldo?",
    );
    await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login?expirou=1"));
  });

  it("Parar cancela o envio sem mostrar erro", async () => {
    global.fetch = jest.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_, rejeitar) =>
          init?.signal?.addEventListener("abort", () =>
            rejeitar(new Error("abortado")),
          ),
        ),
    );
    render(<PerguntarContrato cdContrato="C-002" />);
    await userEvent.type(
      screen.getByLabelText("Sua pergunta"),
      "Qual o saldo?",
    );
    await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Parar" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Parar" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
