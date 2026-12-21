import { formatarMoeda } from "../lib/formato";

describe("formatarMoeda", () => {
  it.each([
    ["10000.00", "R$ 10.000,00"],
    ["0.0005", "R$ 0,0005"],
    ["1234567.5", "R$ 1.234.567,50"],
    ["0", "R$ 0,00"],
    ["12.30", "R$ 12,30"],
    ["-1500.25", "-R$ 1.500,25"],
    ["9007199254740993.12", "R$ 9.007.199.254.740.993,12"],
  ])("formata %s", (entrada, saida) => {
    expect(formatarMoeda(entrada)).toBe(saida);
  });

  it("mostra travessao para nulo", () => {
    expect(formatarMoeda(null)).toBe("—");
  });

  it("devolve o texto original quando nao e decimal", () => {
    expect(formatarMoeda("abc")).toBe("abc");
  });
});
