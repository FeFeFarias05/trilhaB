import { indicators } from "../lib/indicators";
import type { Exception, Suggestion } from "../lib/types";

const exception = (partial: Partial<Exception>): Exception => ({
  id: 1,
  contractCode: "C-001",
  movementId: 1,
  code: "E1",
  severity: "MEDIUM",
  direction: "ABOVE",
  chargedAmount: null,
  dueAmount: null,
  difference: "0.10",
  status: "OPEN",
  obsolete: false,
  calculationMemo: null,
  regionCode: "Sul",
  ...partial,
});

describe("indicadores", () => {
  it("conta só abertas não obsoletas e soma a maior em centavos exatos", () => {
    const r = indicators(
      {
        ok: true,
        data: [
          exception({ difference: "0.10" }),
          exception({ difference: "0.20", severity: "HIGH" }),
          exception({ difference: "510.2" }),
          exception({ difference: "999.00", direction: "BELOW" }),
          exception({ difference: "50.00", status: "APPROVED" }),
          exception({ difference: "70.00", obsolete: true }),
        ],
      },
      { ok: true, data: [{} as Suggestion, {} as Suggestion] },
    );
    expect(r).toEqual({
      open: 4,
      high: 1,
      overcharged: "510.50",
      suggestions: 2,
    });
  });

  it("valor fora do formato de centavos mostra traço em vez de somar errado", () => {
    const r = indicators(
      {
        ok: true,
        data: [
          exception({ difference: "1.00" }),
          exception({ difference: "0.125" }),
        ],
      },
      { ok: true, data: [] },
    );
    expect(r.overcharged).toBeNull();
    expect(r.open).toBe(2);
  });

  it("listas vazias dão zero", () => {
    expect(
      indicators({ ok: true, data: [] }, { ok: true, data: [] }),
    ).toEqual({
      open: 0,
      high: 0,
      overcharged: "0.00",
      suggestions: 0,
    });
  });

  it("lista que falhou dá nulo só no cartão dela", () => {
    expect(indicators({ ok: false }, { ok: true, data: [] })).toEqual({
      open: null,
      high: null,
      overcharged: null,
      suggestions: 0,
    });
  });
});
