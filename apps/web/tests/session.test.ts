import { readSession } from "../lib/session";

function token(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `e30.${body}.assinatura`;
}

describe("readSession", () => {
  it("le papel e regional do payload", () => {
    expect(readSession(token({ role: "AUDITOR", region: "Sul" }))).toEqual({
      role: "AUDITOR",
      region: "Sul",
    });
  });

  it("gestor nao tem regional", () => {
    expect(readSession(token({ role: "MANAGER" }))).toEqual({
      role: "MANAGER",
      region: null,
    });
  });

  it("devolve nulo para token malformado ou papel desconhecido", () => {
    expect(readSession("lixo")).toBeNull();
    expect(readSession(token({ role: "ROOT" }))).toBeNull();
    expect(readSession("a.%%%.c")).toBeNull();
  });
});
