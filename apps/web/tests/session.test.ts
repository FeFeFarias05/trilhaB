import { lerSessao } from "../lib/sessao";

function token(payload: object): string {
  const corpo = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `e30.${corpo}.assinatura`;
}

describe("lerSessao", () => {
  it("le papel e regional do payload", () => {
    expect(lerSessao(token({ papel: "AUDITOR", regional: "Sul" }))).toEqual({
      papel: "AUDITOR",
      regional: "Sul",
    });
  });

  it("gestor nao tem regional", () => {
    expect(lerSessao(token({ papel: "GESTOR" }))).toEqual({
      papel: "GESTOR",
      regional: null,
    });
  });

  it("devolve nulo para token malformado ou papel desconhecido", () => {
    expect(lerSessao("lixo")).toBeNull();
    expect(lerSessao(token({ papel: "ROOT" }))).toBeNull();
    expect(lerSessao("a.%%%.c")).toBeNull();
  });
});
