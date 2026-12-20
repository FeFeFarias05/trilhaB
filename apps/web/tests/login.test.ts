import { POST as login } from "../app/api/login/route";
import { POST as logout } from "../app/api/logout/route";

const TOKEN = "header.payload.assinatura-secreta";

function requisicao(
  corpo: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost:3000/api/login", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(corpo),
  });
}

function requisicaoLogout(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost:3000/api/logout", {
    method: "POST",
    headers,
  });
}

const credenciais = {
  email: "auditor.sul@trilha.test",
  senha: "qualquer-senha-12",
};

function responderBff(status: number, corpo: unknown) {
  return jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(corpo), { status }));
}

const ambienteOriginal = { ...process.env };

beforeEach(() => {
  process.env = { ...ambienteOriginal, BFF_URL: "http://bff.test:3002" };
  delete process.env.TRUST_PROXY_HEADERS;
  delete process.env.COOKIE_SECURE;
});

afterAll(() => {
  process.env = ambienteOriginal;
});

describe("POST /api/login", () => {
  it("grava o cookie httpOnly sem devolver o token no corpo", async () => {
    responderBff(200, { accessToken: TOKEN });
    const resposta = await login(requisicao(credenciais));
    const cookie = resposta.headers.get("set-cookie") ?? "";
    expect(resposta.status).toBe(200);
    expect(cookie).toContain(`trilha_token=${TOKEN}`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/Max-Age=7200/i);
    expect(cookie).not.toMatch(/Secure/i);
    expect(await resposta.text()).not.toContain(TOKEN);
  });

  it("marca o cookie como Secure em producao, salvo COOKIE_SECURE=false", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    responderBff(200, { accessToken: TOKEN });
    const seguro = await login(requisicao(credenciais));
    expect(seguro.headers.get("set-cookie")).toMatch(/Secure/i);

    process.env.COOKIE_SECURE = "false";
    responderBff(200, { accessToken: TOKEN });
    const aberto = await login(requisicao(credenciais));
    expect(aberto.headers.get("set-cookie")).not.toMatch(/Secure/i);
  });

  it("responde 401 generico e sem cookie para credenciais erradas", async () => {
    responderBff(401, { message: "credenciais inválidas", statusCode: 401 });
    const resposta = await login(requisicao(credenciais));
    expect(resposta.status).toBe(401);
    expect(resposta.headers.get("set-cookie")).toBeNull();
    expect(await resposta.json()).toEqual({
      mensagem: "credenciais inválidas",
    });
  });

  it("repassa 429 com mensagem generica", async () => {
    responderBff(429, { message: "ThrottlerException" });
    const resposta = await login(requisicao(credenciais));
    expect(resposta.status).toBe(429);
    expect(resposta.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(await resposta.json())).not.toContain("Throttler");
  });

  it("responde 502 generico quando o BFF esta fora", async () => {
    jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("ECONNREFUSED bff:3002"));
    const resposta = await login(requisicao(credenciais));
    expect(resposta.status).toBe(502);
    expect(resposta.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(await resposta.json())).not.toContain("ECONNREFUSED");
  });

  it("responde 502 quando o BFF devolve 200 sem token", async () => {
    responderBff(200, { outro: 1 });
    const resposta = await login(requisicao(credenciais));
    expect(resposta.status).toBe(502);
    expect(resposta.headers.get("set-cookie")).toBeNull();
  });

  it("responde 400 para corpo invalido sem chamar o BFF", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    const resposta = await login(requisicao({ email: 1 }));
    expect(resposta.status).toBe(400);
    expect(chamada).not.toHaveBeenCalled();
  });

  it("chama o BFF com o corpo, sem cache e com timeout", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    await login(requisicao(credenciais));
    const [url, init] = chamada.mock.calls[0];
    expect(url).toBe("http://bff.test:3002/auth/login");
    expect(init?.method).toBe("POST");
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init?.body))).toEqual(credenciais);
  });

  it("nao repassa X-Forwarded-For do cliente por padrao", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    await login(requisicao(credenciais, { "x-forwarded-for": "6.6.6.6" }));
    const headers = new Headers(chamada.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("usa o ultimo IP de X-Forwarded-For quando TRUST_PROXY_HEADERS=true", async () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const chamada = responderBff(200, { accessToken: TOKEN });
    await login(
      requisicao(credenciais, { "x-forwarded-for": "6.6.6.6, 203.0.113.9" }),
    );
    const headers = new Headers(chamada.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("ignora cabecalho que nao e IP mesmo com TRUST_PROXY_HEADERS=true", async () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const chamada = responderBff(200, { accessToken: TOKEN });
    await login(requisicao(credenciais, { "x-forwarded-for": "lixo<script>" }));
    const headers = new Headers(chamada.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("falha com erro claro quando BFF_URL nao esta definida", async () => {
    delete process.env.BFF_URL;
    await expect(login(requisicao(credenciais))).rejects.toThrow("BFF_URL");
  });
});

describe("protecao contra requisicoes de outra origem", () => {
  const cenarios: [string, Record<string, string>][] = [
    ["Sec-Fetch-Site cross-site", { "sec-fetch-site": "cross-site" }],
    ["Sec-Fetch-Site same-site", { "sec-fetch-site": "same-site" }],
    ["Sec-Fetch-Site none", { "sec-fetch-site": "none" }],
    [
      "Origin de outro host",
      { origin: "http://evil.example", host: "localhost:3000" },
    ],
    ["Origin nulo", { origin: "null", host: "localhost:3000" }],
  ];

  it.each(cenarios)(
    "login recusa com 403 generico: %s",
    async (_nome, headers) => {
      const chamada = responderBff(200, { accessToken: TOKEN });
      const resposta = await login(requisicao(credenciais, headers));
      expect(resposta.status).toBe(403);
      expect(resposta.headers.get("set-cookie")).toBeNull();
      expect(chamada).not.toHaveBeenCalled();
      expect(await resposta.json()).toEqual({
        mensagem: "requisição recusada",
      });
    },
  );

  it.each(cenarios)(
    "logout recusa com 403 generico: %s",
    async (_nome, headers) => {
      const resposta = await logout(requisicaoLogout(headers));
      expect(resposta.status).toBe(403);
      expect(resposta.headers.get("set-cookie")).toBeNull();
    },
  );

  it("aceita same-origin e Origin com o mesmo host", async () => {
    responderBff(200, { accessToken: TOKEN });
    const a = await login(
      requisicao(credenciais, { "sec-fetch-site": "same-origin" }),
    );
    expect(a.status).toBe(200);
    responderBff(200, { accessToken: TOKEN });
    const b = await login(
      requisicao(credenciais, {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      }),
    );
    expect(b.status).toBe(200);
  });
});

describe("validacao do corpo do login", () => {
  it("recusa Content-Type diferente de application/json com 415", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    const resposta = await login(
      new Request("http://localhost:3000/api/login", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(credenciais),
      }),
    );
    expect(resposta.status).toBe(415);
    expect(chamada).not.toHaveBeenCalled();
  });

  it("recusa e-mail com mais de 254 caracteres", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    const email = `${"a".repeat(250)}@x.co`;
    const resposta = await login(requisicao({ email, senha: "x" }));
    expect(resposta.status).toBe(400);
    expect(chamada).not.toHaveBeenCalled();
  });

  it("recusa senha com mais de 128 caracteres e aceita 128", async () => {
    const chamada = responderBff(200, { accessToken: TOKEN });
    const longa = await login(
      requisicao({ email: credenciais.email, senha: "s".repeat(129) }),
    );
    expect(longa.status).toBe(400);
    expect(chamada).not.toHaveBeenCalled();
    const limite = await login(
      requisicao({ email: credenciais.email, senha: "s".repeat(128) }),
    );
    expect(limite.status).toBe(200);
  });
});

describe("POST /api/logout", () => {
  it("marca o cookie apagado como Secure em producao", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    const resposta = await logout(requisicaoLogout());
    expect(resposta.headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("apaga o cookie e responde 204", async () => {
    const resposta = await logout(requisicaoLogout());
    const cookie = resposta.headers.get("set-cookie") ?? "";
    expect(resposta.status).toBe(204);
    expect(cookie).toContain("trilha_token=;");
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/HttpOnly/i);
  });
});
