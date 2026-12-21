import { render, screen, within } from "@testing-library/react";
import { ExceptionList } from "../app/components/exception-list";
import { PendingItemList } from "../app/components/pending-item-list";
import { CalculationMemoPanel } from "../app/components/calculation-memo";
import { axe } from "jest-axe";
import type { Exception, PendingItem } from "../lib/types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

function exception(partial: Partial<Exception>): Exception {
  return {
    id: 1,
    contractCode: "C-001",
    movementId: 10,
    code: "E1",
    severity: "HIGH",
    direction: "ABOVE",
    chargedAmount: "10000.00",
    dueAmount: "0.0005",
    difference: "9999.9995",
    status: "OPEN",
    obsolete: false,
    regionCode: "Sul",
    calculationMemo: {
      rule: "Regra de teste",
      inputs: { chargedUnitPrice: "10.5", reason: "AFTER_END" },
      steps: ["Primeiro passo", "Segundo passo"],
      result: "Resultado de teste",
    },
    ...partial,
  };
}

const sorted: Exception[] = [
  exception({ id: 1, contractCode: "C-009", severity: "HIGH" }),
  exception({
    id: 2,
    contractCode: "C-002",
    severity: "MEDIUM",
    chargedAmount: null,
    dueAmount: null,
    difference: null,
    direction: null,
  }),
  exception({ id: 3, contractCode: "C-005", severity: "LOW" }),
];

describe("ExceptionList", () => {
  it("mostra o status e o selo de obsoleta", () => {
    render(
      <ExceptionList
        result={{
          ok: true,
          data: [exception({ status: "OPEN", obsolete: true })],
        }}
      />,
    );
    expect(
      screen.getByText("não detectada na última auditoria"),
    ).toBeInTheDocument();
    expect(screen.getByText("Aberta")).toBeInTheDocument();
  });

  it("renderiza as linhas na ordem recebida", () => {
    render(<ExceptionList result={{ ok: true, data: sorted }} />);
    const body = screen.getAllByRole("rowgroup")[1];
    const contracts = within(body)
      .getAllByRole("row")
      .map((line) => within(line).getAllByRole("cell")[2].textContent);
    expect(contracts).toEqual(["C-009", "C-002", "C-005"]);
  });

  it("mostra a gravidade como texto", () => {
    render(<ExceptionList result={{ ok: true, data: sorted }} />);
    expect(screen.getByText("Alta")).toBeInTheDocument();
    expect(screen.getByText("Média")).toBeInTheDocument();
    expect(screen.getByText("Baixa")).toBeInTheDocument();
  });

  it("mostra o nome da exceção por extenso e a diferença com o sentido", () => {
    render(<ExceptionList result={{ ok: true, data: sorted }} />);
    const rows = within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row");
    const first = within(rows[0])
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(first).toEqual(
      expect.arrayContaining([
        "E1 · Preço diferente da LPU vigente",
        "R$ 9.999,9995 a maior",
      ]),
    );
    const second = within(rows[1])
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(second.filter((text) => text === "—").length).toBe(1);
  });

  it("só o gestor vê a coluna de regional", () => {
    const { rerender } = render(
      <ExceptionList result={{ ok: true, data: sorted }} />,
    );
    expect(
      screen.queryByRole("columnheader", { name: "Regional" }),
    ).not.toBeInTheDocument();
    rerender(<ExceptionList result={{ ok: true, data: sorted }} showRegion />);
    expect(
      screen.getByRole("columnheader", { name: "Regional" }),
    ).toBeInTheDocument();
  });

  it("não tem violações de acessibilidade", async () => {
    const { container } = render(
      <ExceptionList result={{ ok: true, data: sorted }} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("mostra a memoria de calculo dentro de details", () => {
    render(<CalculationMemoPanel memo={sorted[0].calculationMemo} />);
    const details = screen.getByText("Memória de cálculo").closest("details");
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute("open");
    const scope = within(details as HTMLElement);
    expect(scope.getByText("Regra de teste")).toBeInTheDocument();
    expect(scope.getByText("Preço unitário cobrado")).toBeInTheDocument();
    expect(scope.getByText("R$ 10,50")).toBeInTheDocument();
    expect(scope.getByText("Depois do fim da vigência")).toBeInTheDocument();
    const steps = scope
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(steps).toEqual(["Primeiro passo", "Segundo passo"]);
    expect(scope.getByText("Resultado de teste")).toBeInTheDocument();
  });

  it("formata valores, datas e percentuais na exibicao", () => {
    render(
      <CalculationMemoPanel
        expanded
        memo={{
          rule: "Regra",
          inputs: {
            balanceAfter: "130000.00",
            invoiceIssueDate: "2026-04-10",
            slaAchievedPct: "93.50",
            sequence: "2",
          },
          steps: ["Saldo acumulado após a nota (ordem 2): 130000.00"],
          result: "Saldo excede o teto em 30000.00 em 2026-04-10",
        }}
      />,
    );
    expect(screen.getByText("R$ 130.000,00")).toBeInTheDocument();
    expect(screen.getByText("10/04/2026")).toBeInTheDocument();
    expect(screen.getByText("93,5%")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(
      screen.getByText("Saldo acumulado após a nota (ordem 2): R$ 130.000,00"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Saldo excede o teto em R$ 30.000,00 em 10/04/2026"),
    ).toBeInTheDocument();
  });

  it("tolera memoria de calculo inesperada", () => {
    render(<CalculationMemoPanel memo="lixo" />);
    expect(
      screen.getByText("Memória de cálculo indisponível."),
    ).toBeInTheDocument();
  });

  it("rola na horizontal com foco por teclado e rotulo", () => {
    render(<ExceptionList result={{ ok: true, data: sorted }} />);
    const region = screen.getByRole("region", { name: "Lista de exceções" });
    expect(region).toHaveAttribute("tabindex", "0");
  });

  it("mostra estado vazio", () => {
    render(<ExceptionList result={{ ok: true, data: [] }} />);
    expect(
      screen.getByText(/Nenhuma exceção encontrada para a sua regional/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("mostra erro amigavel sem detalhe tecnico e sem dados", () => {
    render(<ExceptionList result={{ ok: false }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Não foi possível carregar as exceções agora. Tente novamente em instantes.",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("PendingItemList", () => {
  const pendingItems: PendingItem[] = [
    {
      id: 1,
      contractCode: "C-013",
      movementId: 7,
      miroDocNumber: "MIRO-0013",
      line: 1,
      measurementRefId: null,
      reason: "NO_PRICE_IN_FORCE",
      regionCode: "Sul",
    },
  ];

  it("mostra contrato, regional, documento e motivo legivel", () => {
    render(<PendingItemList result={{ ok: true, data: pendingItems }} />);
    const line = within(screen.getAllByRole("rowgroup")[1]).getAllByRole(
      "row",
    )[0];
    const cells = within(line)
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(cells).toEqual([
      "C-013",
      "Sul",
      "MIRO-0013",
      "Sem preço vigente na data de execução do serviço",
    ]);
  });

  it("mostra estado vazio", () => {
    render(<PendingItemList result={{ ok: true, data: [] }} />);
    expect(
      screen.getByText(/Nenhuma pendência na sua regional/),
    ).toBeInTheDocument();
  });

  it("mostra erro amigavel", () => {
    render(<PendingItemList result={{ ok: false }} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as pendências agora.",
    );
  });
});
