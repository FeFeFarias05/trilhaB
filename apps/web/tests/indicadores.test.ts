import { indicadores } from "../lib/indicadores";
import type { Excecao, Sugestao } from "../lib/tipos";

const excecao = (parcial: Partial<Excecao>): Excecao => ({
  id: 1,
  cdContrato: "C-001",
  idMovimento: 1,
  codigo: "E1",
  gravidade: "MEDIA",
  sentido: "A_MAIOR",
  valorCobrado: null,
  valorDevido: null,
  diferenca: "0.10",
  status: "ABERTA",
  obsoleta: false,
  memoriaCalculo: null,
  cdRegional: "Sul",
  ...parcial,
});

describe("indicadores", () => {
  it("conta só abertas não obsoletas e soma a maior em centavos exatos", () => {
    const r = indicadores(
      {
        ok: true,
        dados: [
          excecao({ diferenca: "0.10" }),
          excecao({ diferenca: "0.20", gravidade: "ALTA" }),
          excecao({ diferenca: "510.2" }),
          excecao({ diferenca: "999.00", sentido: "A_MENOR" }),
          excecao({ diferenca: "50.00", status: "APROVADA" }),
          excecao({ diferenca: "70.00", obsoleta: true }),
        ],
      },
      { ok: true, dados: [{} as Sugestao, {} as Sugestao] },
    );
    expect(r).toEqual({
      abertas: 4,
      altas: 1,
      cobradoAMaior: "510.50",
      sugestoes: 2,
    });
  });

  it("valor fora do formato de centavos mostra traço em vez de somar errado", () => {
    const r = indicadores(
      {
        ok: true,
        dados: [
          excecao({ diferenca: "1.00" }),
          excecao({ diferenca: "0.125" }),
        ],
      },
      { ok: true, dados: [] },
    );
    expect(r.cobradoAMaior).toBeNull();
    expect(r.abertas).toBe(2);
  });

  it("listas vazias dão zero", () => {
    expect(
      indicadores({ ok: true, dados: [] }, { ok: true, dados: [] }),
    ).toEqual({
      abertas: 0,
      altas: 0,
      cobradoAMaior: "0.00",
      sugestoes: 0,
    });
  });

  it("lista que falhou dá nulo só no cartão dela", () => {
    expect(indicadores({ ok: false }, { ok: true, dados: [] })).toEqual({
      abertas: null,
      altas: null,
      cobradoAMaior: null,
      sugestoes: 0,
    });
  });
});
