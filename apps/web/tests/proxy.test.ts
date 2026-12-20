import { NextRequest } from "next/server";
import { config, proxy } from "../proxy";

function pedir(caminho: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost:3000${caminho}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy", () => {
  it("manda para /login quem nao tem cookie", () => {
    const resposta = proxy(pedir("/"));
    expect(resposta.status).toBe(307);
    expect(new URL(resposta.headers.get("location") ?? "").pathname).toBe(
      "/login",
    );
  });

  it("manda para /login nas abas internas sem cookie", () => {
    const resposta = proxy(pedir("/?aba=pendencias"));
    expect(new URL(resposta.headers.get("location") ?? "").pathname).toBe(
      "/login",
    );
  });

  it("deixa passar a pagina de login sem cookie", () => {
    const resposta = proxy(pedir("/login"));
    expect(resposta.headers.get("location")).toBeNull();
    expect(resposta.status).toBe(200);
  });

  it("deixa passar quem tem cookie", () => {
    const resposta = proxy(pedir("/", "trilha_token=abc"));
    expect(resposta.headers.get("location")).toBeNull();
  });

  it("manda para / quem ja esta autenticado e abre /login", () => {
    const resposta = proxy(pedir("/login", "trilha_token=abc"));
    expect(resposta.status).toBe(307);
    expect(new URL(resposta.headers.get("location") ?? "").pathname).toBe("/");
  });

  it("apaga o cookie e mostra o login quando a sessao expirou", () => {
    const resposta = proxy(pedir("/login?expirou=1", "trilha_token=abc"));
    expect(resposta.headers.get("location")).toBeNull();
    expect(resposta.headers.get("set-cookie")).toMatch(/trilha_token=;/);
  });

  it("nao intercepta assets estaticos nem as rotas de login e logout", () => {
    const padrao = new RegExp(`^${config.matcher[0]}$`);
    expect(padrao.test("/")).toBe(true);
    expect(padrao.test("/login")).toBe(true);
    expect(padrao.test("/_next/static/chunks/app.js")).toBe(false);
    expect(padrao.test("/_next/image")).toBe(false);
    expect(padrao.test("/favicon.ico")).toBe(false);
    expect(padrao.test("/api/login")).toBe(false);
    expect(padrao.test("/api/logout")).toBe(false);
  });
});
