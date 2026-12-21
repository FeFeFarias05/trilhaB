import { NextRequest } from "next/server";
import { config, proxy } from "../proxy";

function ask(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy", () => {
  it("manda para /login quem nao tem cookie", () => {
    const response = proxy(ask("/"));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
      "/login",
    );
  });

  it("manda para /login nas abas internas sem cookie", () => {
    const response = proxy(ask("/?tab=pending-items"));
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
      "/login",
    );
  });

  it("deixa passar a pagina de login sem cookie", () => {
    const response = proxy(ask("/login"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.status).toBe(200);
  });

  it("deixa passar quem tem cookie", () => {
    const response = proxy(ask("/", "trilha_token=abc"));
    expect(response.headers.get("location")).toBeNull();
  });

  it("manda para / quem ja esta autenticado e abre /login", () => {
    const response = proxy(ask("/login", "trilha_token=abc"));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/");
  });

  it("apaga o cookie e mostra o login quando a sessao expirou", () => {
    const response = proxy(ask("/login?expired=1", "trilha_token=abc"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("set-cookie")).toMatch(/trilha_token=;/);
  });

  it("nao intercepta assets estaticos nem as rotas de login e logout", () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`);
    expect(pattern.test("/")).toBe(true);
    expect(pattern.test("/login")).toBe(true);
    expect(pattern.test("/_next/static/chunks/app.js")).toBe(false);
    expect(pattern.test("/_next/image")).toBe(false);
    expect(pattern.test("/favicon.ico")).toBe(false);
    expect(pattern.test("/api/login")).toBe(false);
    expect(pattern.test("/api/logout")).toBe(false);
  });
});
