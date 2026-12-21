import { axe } from "jest-axe";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  TextDecoder as DecodificadorNode,
  TextEncoder as CodificadorNode,
} from "node:util";
import { LinhaDoTempo, resumoVigente } from "../app/componentes/linha-do-tempo";
import { Minuta } from "../app/componentes/minuta";
import type { LinhaDoTempo as Dados } from "../lib/tipos";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

Object.assign(globalThis, { TextDecoder: DecodificadorNode });

const dados: Dados = {
  dtInicio: "2026-01-01",
  dtFimOriginal: "2026-12-31",
  eventos: [
    {
      id: 1,
      tipo: "SUSPENSAO",
      origem: "IA",
      status: "APROVADO",
      dtInicio: "2026-03-10",
      dtFim: "2026-03-20",
      valor: null,
      trechoLiteral: "t",
    },
    {
      id: 2,
      tipo: "PRORROGACAO",
      origem: "IA",
      status: "SUGERIDO",
      dtInicio: null,
      dtFim: "2027-03-31",
      valor: null,
      trechoLiteral: "t",
    },
  ],
  precos: [
    {
      idSeq: 1,
      vlUnitario: "10.00",
      dtInicioVigencia: "2026-01-01",
      dtFimVigencia: null,
      nrAditivoOrigem: null,
    },
  ],
  vigenteNaCompetencia: {
    fimEfetivo: "2026-12-31",
    dataCorte: null,
    suspenso: true,
    idEventosAplicados: [1],
    precoVigente: {
      idSeq: 1,
      vlUnitario: "10.00",
      dtInicioVigencia: "2026-01-01",
      dtFimVigencia: null,
      nrAditivoOrigem: null,
    },
  },
};

describe("LinhaDoTempo", () => {
  it("escreve por extenso o que vale na competência e esmaece o sugerido", () => {
    expect(resumoVigente(dados, "2026-03-15")).toBe(
      "vigente em 15/03/2026: suspensão de 10/03/2026 a 20/03/2026; preço unitário R$ 10,00; fim efetivo 31/12/2026",
    );
    render(<LinhaDoTempo dados={dados} competencia="2026-03-15" />);
    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Prorrogação em 31\/03\/2027 \(sugerido, não aprovado\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Competência .* 15\/03\/2026/)).toBeInTheDocument();
  });

  it("linha do tempo não tem violações de acessibilidade", async () => {
    const { container } = render(
      <LinhaDoTempo dados={dados} competencia="2026-03-15" />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sem competência avisa que não há o que destacar", () => {
    render(
      <LinhaDoTempo
        dados={{ ...dados, vigenteNaCompetencia: null }}
        competencia={null}
      />,
    );
    expect(screen.getByText(/Sem boletim de medição/)).toBeInTheDocument();
  });
});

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

describe("Minuta", () => {
  it("mostra o texto conforme chega e permite copiar ao terminar", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      body: corpoEmPedacos(["RASCUNHO ", "Assunto"]),
    });
    const escrever = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText: escrever } });
    render(<Minuta id={7} />);
    expect(screen.getByText("Gerando minuta…").parentElement).toHaveAttribute(
      "aria-busy",
      "true",
    );
    const copiar = await screen.findByRole("button", { name: "Copiar" });
    expect(screen.getByText("RASCUNHO Assunto")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/excecoes/7/minuta",
      expect.anything(),
    );
    await userEvent.click(copiar);
    expect(escrever).toHaveBeenCalledWith("RASCUNHO Assunto");
    expect(screen.getByRole("button", { name: "Copiada" })).toBeInTheDocument();
  });

  it("limite atingido explica o que fazer", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 429, ok: false, body: null });
    render(<Minuta id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Limite de 20 minutas por minuto",
    );
  });

  it("cópia recusada avisa no botão", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      body: corpoEmPedacos(["texto"]),
    });
    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn().mockRejectedValue(new Error("negado")),
      },
    });
    render(<Minuta id={7} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Copiar" }),
    );
    expect(
      screen.getByRole("button", { name: "Não foi possível copiar" }),
    ).toBeInTheDocument();
  });

  it("falha mostra erro e 401 manda para o login", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 502, ok: false, body: null });
    const { unmount } = render(<Minuta id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível gerar a minuta",
    );
    unmount();
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 401, ok: false, body: null });
    await act(async () => {
      render(<Minuta id={7} />);
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login?expirou=1"));
  });
});
