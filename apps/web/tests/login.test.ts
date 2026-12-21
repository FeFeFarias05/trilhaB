import { POST as login } from "../app/api/login/route";
import { POST as logout } from "../app/api/logout/route";

const TOKEN = "header.payload.assinatura-secreta";

function httpRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost:3000/api/login", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function logoutRequest(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost:3000/api/logout", {
    method: "POST",
    headers,
  });
}

const credentials = {
  email: "auditor.sul@trilha.test",
  password: "qualquer-senha-12",
};

function bffResponds(status: number, body: unknown) {
  return jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

const originalEnv = { ...process.env };

beforeEach(() => {
  process.env = { ...originalEnv, BFF_URL: "http://bff.test:3002" };
  delete process.env.TRUST_PROXY_HEADERS;
  delete process.env.COOKIE_SECURE;
});

afterAll(() => {
  process.env = originalEnv;
});

describe("POST /api/login", () => {
  it("grava o cookie httpOnly sem devolver o token no corpo", async () => {
    bffResponds(200, { accessToken: TOKEN });
    const response = await login(httpRequest(credentials));
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(response.status).toBe(200);
    expect(cookie).toContain(`trilha_token=${TOKEN}`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/Max-Age=7200/i);
    expect(cookie).not.toMatch(/Secure/i);
    expect(await response.text()).not.toContain(TOKEN);
  });

  it("marca o cookie como Secure em producao, salvo COOKIE_SECURE=false", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    bffResponds(200, { accessToken: TOKEN });
    const secure = await login(httpRequest(credentials));
    expect(secure.headers.get("set-cookie")).toMatch(/Secure/i);

    process.env.COOKIE_SECURE = "false";
    bffResponds(200, { accessToken: TOKEN });
    const open = await login(httpRequest(credentials));
    expect(open.headers.get("set-cookie")).not.toMatch(/Secure/i);
  });

  it("responde 401 generico e sem cookie para credenciais erradas", async () => {
    bffResponds(401, { message: "credenciais inválidas", statusCode: 401 });
    const response = await login(httpRequest(credentials));
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await response.json()).toEqual({
      message: "credenciais inválidas",
    });
  });

  it("repassa 429 com mensagem generica", async () => {
    bffResponds(429, { message: "ThrottlerException" });
    const response = await login(httpRequest(credentials));
    expect(response.status).toBe(429);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(await response.json())).not.toContain("Throttler");
  });

  it("responde 502 generico quando o BFF esta fora", async () => {
    jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("ECONNREFUSED bff:3002"));
    const response = await login(httpRequest(credentials));
    expect(response.status).toBe(502);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(await response.json())).not.toContain("ECONNREFUSED");
  });

  it("responde 502 quando o BFF devolve 200 sem token", async () => {
    bffResponds(200, { another: 1 });
    const response = await login(httpRequest(credentials));
    expect(response.status).toBe(502);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("responde 400 para corpo invalido sem chamar o BFF", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    const response = await login(httpRequest({ email: 1 }));
    expect(response.status).toBe(400);
    expect(call).not.toHaveBeenCalled();
  });

  it("chama o BFF com o corpo, sem cache e com timeout", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    await login(httpRequest(credentials));
    const [url, init] = call.mock.calls[0];
    expect(url).toBe("http://bff.test:3002/auth/login");
    expect(init?.method).toBe("POST");
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init?.body))).toEqual(credentials);
  });

  it("nao repassa X-Forwarded-For do cliente por padrao", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    await login(httpRequest(credentials, { "x-forwarded-for": "6.6.6.6" }));
    const headers = new Headers(call.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("usa o ultimo IP de X-Forwarded-For quando TRUST_PROXY_HEADERS=true", async () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const call = bffResponds(200, { accessToken: TOKEN });
    await login(
      httpRequest(credentials, { "x-forwarded-for": "6.6.6.6, 203.0.113.9" }),
    );
    const headers = new Headers(call.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("ignora cabecalho que nao e IP mesmo com TRUST_PROXY_HEADERS=true", async () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const call = bffResponds(200, { accessToken: TOKEN });
    await login(httpRequest(credentials, { "x-forwarded-for": "lixo<script>" }));
    const headers = new Headers(call.mock.calls[0][1]?.headers);
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("falha com erro claro quando BFF_URL nao esta definida", async () => {
    delete process.env.BFF_URL;
    await expect(login(httpRequest(credentials))).rejects.toThrow("BFF_URL");
  });
});

describe("protecao contra requisicoes de outra origem", () => {
  const scenarios: [string, Record<string, string>][] = [
    ["Sec-Fetch-Site cross-site", { "sec-fetch-site": "cross-site" }],
    ["Sec-Fetch-Site same-site", { "sec-fetch-site": "same-site" }],
    ["Sec-Fetch-Site none", { "sec-fetch-site": "none" }],
    [
      "Origin de outro host",
      { origin: "http://evil.example", host: "localhost:3000" },
    ],
    ["Origin nulo", { origin: "null", host: "localhost:3000" }],
  ];

  it.each(scenarios)(
    "login recusa com 403 generico: %s",
    async (_name, headers) => {
      const call = bffResponds(200, { accessToken: TOKEN });
      const response = await login(httpRequest(credentials, headers));
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(call).not.toHaveBeenCalled();
      expect(await response.json()).toEqual({
        message: "requisição recusada",
      });
    },
  );

  it.each(scenarios)(
    "logout recusa com 403 generico: %s",
    async (_name, headers) => {
      const response = await logout(logoutRequest(headers));
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
    },
  );

  it("aceita same-origin e Origin com o mesmo host", async () => {
    bffResponds(200, { accessToken: TOKEN });
    const a = await login(
      httpRequest(credentials, { "sec-fetch-site": "same-origin" }),
    );
    expect(a.status).toBe(200);
    bffResponds(200, { accessToken: TOKEN });
    const b = await login(
      httpRequest(credentials, {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      }),
    );
    expect(b.status).toBe(200);
  });
});

describe("validacao do corpo do login", () => {
  it("recusa Content-Type diferente de application/json com 415", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    const response = await login(
      new Request("http://localhost:3000/api/login", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(credentials),
      }),
    );
    expect(response.status).toBe(415);
    expect(call).not.toHaveBeenCalled();
  });

  it("recusa e-mail com mais de 254 caracteres", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    const email = `${"a".repeat(250)}@x.co`;
    const response = await login(httpRequest({ email, password: "x" }));
    expect(response.status).toBe(400);
    expect(call).not.toHaveBeenCalled();
  });

  it("recusa senha com mais de 128 caracteres e aceita 128", async () => {
    const call = bffResponds(200, { accessToken: TOKEN });
    const long = await login(
      httpRequest({ email: credentials.email, password: "s".repeat(129) }),
    );
    expect(long.status).toBe(400);
    expect(call).not.toHaveBeenCalled();
    const limit = await login(
      httpRequest({ email: credentials.email, password: "s".repeat(128) }),
    );
    expect(limit.status).toBe(200);
  });
});

describe("POST /api/logout", () => {
  it("marca o cookie apagado como Secure em producao", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    const response = await logout(logoutRequest());
    expect(response.headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("apaga o cookie e responde 204", async () => {
    const response = await logout(logoutRequest());
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(response.status).toBe(204);
    expect(cookie).toContain("trilha_token=;");
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/HttpOnly/i);
  });
});
