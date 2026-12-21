import { render, screen, within } from "@testing-library/react";
import { ListaExcecoes } from "../app/componentes/lista-excecoes";
import { ListaPendencias } from "../app/componentes/lista-pendencias";
import { MemoriaDeCalculo } from "../app/componentes/memoria-calculo";
import { axe } from "jest-axe";
import type { Excecao, Pendencia } from "../lib/tipos";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

function excecao(parcial: Partial<Excecao>): Excecao {
  return {
    id: 1,
    cdContrato: "C-001",
    idMovimento: 10,
    codigo: "E1",
    gravidade: "ALTA",
    sentido: "A_MAIOR",
    valorCobrado: "10000.00",
    valorDevido: "0.0005",
    diferenca: "9999.9995",
    status: "ABERTA",
    obsoleta: false,
    cdRegional: "Sul",
    memoriaCalculo: {
      regra: "Regra de teste",
      entradas: { vlUnitarioCobrado: "10.5", precoVigente: "9.5" },
      passos: ["Primeiro passo", "Segundo passo"],
      resultado: "Resultado de teste",
    },
    ...parcial,
  };
}

const ordenadas: Excecao[] = [
  excecao({ id: 1, cdContrato: "C-009", gravidade: "ALTA" }),
  excecao({
    id: 2,
    cdContrato: "C-002",
    gravidade: "MEDIA",
    valorCobrado: null,
    valorDevido: null,
    diferenca: null,
    sentido: null,
  }),
  excecao({ id: 3, cdContrato: "C-005", gravidade: "BAIXA" }),
];

describe("ListaExcecoes", () => {
  it("mostra o status e o selo de obsoleta", () => {
    render(
      <ListaExcecoes
        resultado={{
          ok: true,
          dados: [excecao({ status: "ABERTA", obsoleta: true })],
        }}
      />,
    );
    expect(
      screen.getByText("não detectada na última auditoria"),
    ).toBeInTheDocument();
    expect(screen.getByText("Aberta")).toBeInTheDocument();
  });

  it("renderiza as linhas na ordem recebida", () => {
    render(<ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />);
    const corpo = screen.getAllByRole("rowgroup")[1];
    const contratos = within(corpo)
      .getAllByRole("row")
      .map((linha) => within(linha).getAllByRole("cell")[2].textContent);
    expect(contratos).toEqual(["C-009", "C-002", "C-005"]);
  });

  it("mostra a gravidade como texto", () => {
    render(<ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />);
    expect(screen.getByText("Alta")).toBeInTheDocument();
    expect(screen.getByText("Média")).toBeInTheDocument();
    expect(screen.getByText("Baixa")).toBeInTheDocument();
  });

  it("mostra o nome da exceção por extenso e a diferença com o sentido", () => {
    render(<ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />);
    const linhas = within(screen.getAllByRole("rowgroup")[1]).getAllByRole(
      "row",
    );
    const primeira = within(linhas[0])
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(primeira).toEqual(
      expect.arrayContaining([
        "E1 · Preço diferente da LPU vigente",
        "R$ 9.999,9995 a maior",
      ]),
    );
    const segunda = within(linhas[1])
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(segunda.filter((texto) => texto === "—").length).toBe(1);
  });

  it("só o gestor vê a coluna de regional", () => {
    const { rerender } = render(
      <ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />,
    );
    expect(
      screen.queryByRole("columnheader", { name: "Regional" }),
    ).not.toBeInTheDocument();
    rerender(
      <ListaExcecoes
        resultado={{ ok: true, dados: ordenadas }}
        mostrarRegional
      />,
    );
    expect(
      screen.getByRole("columnheader", { name: "Regional" }),
    ).toBeInTheDocument();
  });

  it("não tem violações de acessibilidade", async () => {
    const { container } = render(
      <ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("mostra a memoria de calculo dentro de details", () => {
    render(<MemoriaDeCalculo memoria={ordenadas[0].memoriaCalculo} />);
    const detalhes = screen.getByText("Memória de cálculo").closest("details");
    expect(detalhes).not.toBeNull();
    expect(detalhes).not.toHaveAttribute("open");
    const escopo = within(detalhes as HTMLElement);
    expect(escopo.getByText("Regra de teste")).toBeInTheDocument();
    expect(escopo.getByText("vlUnitarioCobrado")).toBeInTheDocument();
    expect(escopo.getByText("10.5")).toBeInTheDocument();
    const passos = escopo
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(passos).toEqual(["Primeiro passo", "Segundo passo"]);
    expect(escopo.getByText("Resultado de teste")).toBeInTheDocument();
  });

  it("tolera memoria de calculo inesperada", () => {
    render(<MemoriaDeCalculo memoria="lixo" />);
    expect(
      screen.getByText("Memória de cálculo indisponível."),
    ).toBeInTheDocument();
  });

  it("rola na horizontal com foco por teclado e rotulo", () => {
    render(<ListaExcecoes resultado={{ ok: true, dados: ordenadas }} />);
    const regiao = screen.getByRole("region", { name: "Lista de exceções" });
    expect(regiao).toHaveAttribute("tabindex", "0");
  });

  it("mostra estado vazio", () => {
    render(<ListaExcecoes resultado={{ ok: true, dados: [] }} />);
    expect(
      screen.getByText(/Nenhuma exceção encontrada para a sua regional/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("mostra erro amigavel sem detalhe tecnico e sem dados", () => {
    render(<ListaExcecoes resultado={{ ok: false }} />);
    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent(
      "Não foi possível carregar as exceções agora. Tente novamente em instantes.",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("ListaPendencias", () => {
  const pendencias: Pendencia[] = [
    {
      id: 1,
      cdContrato: "C-013",
      idMovimento: 7,
      nrDocMiro: "MIRO-0013",
      linha: 1,
      idBoletimRef: null,
      motivo: "SEM_PRECO_VIGENTE",
      cdRegional: "Sul",
    },
  ];

  it("mostra contrato, regional, documento e motivo legivel", () => {
    render(<ListaPendencias resultado={{ ok: true, dados: pendencias }} />);
    const linha = within(screen.getAllByRole("rowgroup")[1]).getAllByRole(
      "row",
    )[0];
    const celulas = within(linha)
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(celulas).toEqual([
      "C-013",
      "Sul",
      "MIRO-0013",
      "Sem preço vigente na data de execução do serviço",
    ]);
  });

  it("mostra estado vazio", () => {
    render(<ListaPendencias resultado={{ ok: true, dados: [] }} />);
    expect(
      screen.getByText("Nenhuma pendência encontrada para a sua regional."),
    ).toBeInTheDocument();
  });

  it("mostra erro amigavel", () => {
    render(<ListaPendencias resultado={{ ok: false }} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as pendências agora.",
    );
  });
});
