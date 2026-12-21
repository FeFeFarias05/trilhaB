import { axe } from "jest-axe";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  TextDecoder as NodeTextDecoder,
  TextEncoder as NodeTextEncoder,
} from "node:util";
import { Timeline, termSummary } from "../app/components/timeline";
import { Draft } from "../app/components/draft";
import type { Timeline as TimelineData } from "../lib/types";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

Object.assign(globalThis, { TextDecoder: NodeTextDecoder });

const data: TimelineData = {
  startDate: "2026-01-01",
  originalEndDate: "2026-12-31",
  events: [
    {
      id: 1,
      type: "SUSPENSION",
      source: "AI",
      status: "APPROVED",
      startDate: "2026-03-10",
      endDate: "2026-03-20",
      amount: null,
      literalExcerpt: "t",
    },
    {
      id: 2,
      type: "EXTENSION",
      source: "AI",
      status: "SUGGESTED",
      startDate: null,
      endDate: "2027-03-31",
      amount: null,
      literalExcerpt: "t",
    },
  ],
  prices: [
    {
      seqId: 1,
      unitPrice: "10.00",
      termStartDate: "2026-01-01",
      termEndDate: null,
      sourceAddendumNumber: null,
    },
  ],
  termAtServiceDate: {
    effectiveEnd: "2026-12-31",
    cutoffDate: null,
    suspended: true,
    appliedEventIds: [1],
    currentPrice: {
      seqId: 1,
      unitPrice: "10.00",
      termStartDate: "2026-01-01",
      termEndDate: null,
      sourceAddendumNumber: null,
    },
  },
};

describe("Timeline", () => {
  it("escreve por extenso o que vale na competência e esmaece o sugerido", () => {
    expect(termSummary(data, "2026-03-15")).toBe(
      "vigente em 15/03/2026: suspensão de 10/03/2026 a 20/03/2026; preço unitário R$ 10,00; fim efetivo 31/12/2026",
    );
    render(<Timeline data={data} serviceDate="2026-03-15" />);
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
      <Timeline data={data} serviceDate="2026-03-15" />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sem competência avisa que não há o que destacar", () => {
    render(
      <Timeline
        data={{ ...data, termAtServiceDate: null }}
        serviceDate={null}
      />,
    );
    expect(screen.getByText(/Sem boletim de medição/)).toBeInTheDocument();
  });
});

const chunkedBody = (chunks: string[]) => {
  const queue = chunks.map((p) => new NodeTextEncoder().encode(p));
  return {
    getReader: () => ({
      read: async () => {
        const value = queue.shift();
        return value
          ? { done: false, value }
          : { done: true, value: undefined };
      },
    }),
  };
};

describe("Draft", () => {
  it("mostra o texto conforme chega e permite copiar ao terminar", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      body: chunkedBody(["RASCUNHO ", "Assunto"]),
    });
    const write = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText: write } });
    render(<Draft id={7} />);
    expect(screen.getByText("Gerando minuta…").parentElement).toHaveAttribute(
      "aria-busy",
      "true",
    );
    const copy = await screen.findByRole("button", { name: "Copiar" });
    expect(screen.getByText("RASCUNHO Assunto")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/exceptions/7/draft",
      expect.anything(),
    );
    await userEvent.click(copy);
    expect(write).toHaveBeenCalledWith("RASCUNHO Assunto");
    expect(screen.getByRole("button", { name: "Copiada" })).toBeInTheDocument();
  });

  it("limite atingido explica o que fazer", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 429, ok: false, body: null });
    render(<Draft id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Limite de 20 minutas por minuto",
    );
  });

  it("cópia recusada avisa no botão", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      body: chunkedBody(["texto"]),
    });
    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn().mockRejectedValue(new Error("negado")),
      },
    });
    render(<Draft id={7} />);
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
    const { unmount } = render(<Draft id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível gerar a minuta",
    );
    unmount();
    global.fetch = jest
      .fn()
      .mockResolvedValue({ status: 401, ok: false, body: null });
    await act(async () => {
      render(<Draft id={7} />);
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login?expired=1"));
  });
});
