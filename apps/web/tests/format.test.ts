import { formatMemoInput, formatMemoText, formatMoney } from "../lib/format";

describe("formatarMoeda", () => {
  it.each([
    ["10000.00", "R$ 10.000,00"],
    ["0.0005", "R$ 0,0005"],
    ["1234567.5", "R$ 1.234.567,50"],
    ["0", "R$ 0,00"],
    ["12.30", "R$ 12,30"],
    ["-1500.25", "-R$ 1.500,25"],
    ["9007199254740993.12", "R$ 9.007.199.254.740.993,12"],
  ])("formata %s", (input, expected) => {
    expect(formatMoney(input)).toBe(expected);
  });

  it("mostra travessao para nulo", () => {
    expect(formatMoney(null)).toBe("—");
  });

  it("devolve o texto original quando nao e decimal", () => {
    expect(formatMoney("abc")).toBe("abc");
  });
});

describe("memoria de calculo", () => {
  it.each([
    ["totalCeiling", "10000.00", "R$ 10.000,00"],
    ["balanceAfter", "130000.00", "R$ 130.000,00"],
    ["invoiceIssueDate", "2026-04-10", "10/04/2026"],
    ["slaAchievedPct", "93.00", "93%"],
    ["slaTargetPct", "98", "98%"],
    ["slaAchievedPct", "93.50", "93,5%"],
    ["sequence", "2", "2"],
    ["measuredQuantity", "100.5", "100.5"],
    ["exactDueAmount", "9489.7959183673469388", "R$ 9.489,7959"],
    ["exactDueAmount", "10.5", "R$ 10,50"],
    ["exactDueAmount", "10.12345", "R$ 10,1234"],
    ["exactDueAmount", "10.99999", "R$ 10,9999"],
    ["exactDueAmount", "-9489.7959183673469388", "-R$ 9.489,7959"],
    ["currentPrice", "0.0005", "R$ 0,0005"],
    ["roundedDueAmount", "9489.80", "R$ 9.489,80"],
    ["exactDueAmount", "abc", "abc"],
  ])("formata a entrada %s=%s", (key, value, expected) => {
    expect(formatMemoInput(key, value)).toBe(expected);
  });

  it.each([
    [
      "Saldo acumulado após a nota (ordem 2): 130000.00",
      "Saldo acumulado após a nota (ordem 2): R$ 130.000,00",
    ],
    ["Saldo excede o teto em 30000.00", "Saldo excede o teto em R$ 30.000,00"],
    ["Data de emissão: 2026-04-10", "Data de emissão: 10/04/2026"],
    ["Preço 0.0005 e SLA 93.00%", "Preço 0.0005 e SLA 93.00%"],
    ["Valor 10000.00", "Valor R$ 10.000,00"],
    ["com SLA 93.50 e meta 98", "com SLA 93.50 e meta 98"],
    ["Prazo residual: 30 dias", "Prazo residual: 30 dias"],
    ["Saldo excede em 30000.00.", "Saldo excede em R$ 30.000,00."],
    ["Nota em 2026-04-10.", "Nota em 10/04/2026."],
    ["Contrato CT-2026-04-100", "Contrato CT-2026-04-100"],
    ["Código 12026-04-10", "Código 12026-04-10"],
    ["Código 2026-04-101", "Código 2026-04-101"],
    ["Saldo -1500.25", "Saldo -R$ 1.500,25"],
    ["Total 9007199254740993.12", "Total R$ 9.007.199.254.740.993,12"],
    ["Faixa 1.234.56", "Faixa 1.234.56"],
    ["Valor 12.345", "Valor 12.345"],
  ])("formata o texto %s", (input, expected) => {
    expect(formatMemoText(input)).toBe(expected);
  });
});
