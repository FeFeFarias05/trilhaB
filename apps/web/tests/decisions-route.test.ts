import { GET, POST } from "../app/api/exceptions/[id]/decisions/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const decisionBody = { action: "APPROVE", expectedStatus: "OPEN" };
const post = (
  headers: Record<string, string> = {},
  body: string = JSON.stringify(decisionBody),
) =>
  new Request("http://localhost:3000/api/exceptions/7/decisions", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });

const originalEnv = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...originalEnv, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = originalEnv;
});

const bffResponds = (status: number, data: unknown = { ok: true }) =>
  jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(data), { status }));

describe("rota de decisões", () => {
  it("POST repassa corpo e token do cookie para o BFF", async () => {
    const spy = bffResponds(201, { id: 7, status: "APPROVED" });
    const res = await POST(post(), ctx("7"));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 7, status: "APPROVED" });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://bff.test:3002/exceptions/7/decisions");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify(decisionBody));
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer tok.en.x",
    );
  });

  it.each([400, 403, 404, 409])("POST repassa %i do BFF", async (status) => {
    bffResponds(status, { message: "m" });
    const res = await POST(post(), ctx("7"));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ message: "m" });
  });

  it("POST de outra origem recebe 403 sem chamar o BFF", async () => {
    const spy = jest.spyOn(global, "fetch");
    expect(
      (await POST(post({ "sec-fetch-site": "cross-site" }), ctx("7"))).status,
    ).toBe(403);
    expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    ["id inválido", () => POST(post(), ctx("abc")), 400],
    ["id zero", () => POST(post(), ctx("0")), 400],
    [
      "sem json",
      () => POST(post({ "content-type": "text/plain" }), ctx("7")),
      415,
    ],
    ["json quebrado", () => POST(post({}, "{"), ctx("7")), 400],
    [
      "corpo grande",
      () => POST(post({}, JSON.stringify({ c: "x".repeat(5000) })), ctx("7")),
      413,
    ],
  ])("%s é recusado sem chamar o BFF", async (_name, callApi, status) => {
    const spy = jest.spyOn(global, "fetch");
    expect((await callApi()).status).toBe(status);
    expect(spy).not.toHaveBeenCalled();
  });

  it("POST sem cookie responde 401 sem ler o corpo", async () => {
    cookie.value = undefined;
    const httpRequest = post();
    const spy = jest.spyOn(httpRequest, "text");
    expect((await POST(httpRequest, ctx("7"))).status).toBe(401);
    expect(spy).not.toHaveBeenCalled();
  });

  it("content-length acima do limite responde 413 sem ler o corpo", async () => {
    const httpRequest = post({ "content-length": "100000" });
    const spy = jest.spyOn(httpRequest, "text");
    expect((await POST(httpRequest, ctx("7"))).status).toBe(413);
    expect(spy).not.toHaveBeenCalled();
  });

  it("corpo com muitos bytes multibyte responde 413", async () => {
    const largeBody = JSON.stringify({ c: "é".repeat(2100) });
    expect((await POST(post({}, largeBody), ctx("7"))).status).toBe(413);
  });

  it("sem cookie responde 401 sem chamar o BFF", async () => {
    cookie.value = undefined;
    const spy = jest.spyOn(global, "fetch");
    expect(
      (await GET(new Request("http://localhost:3000/x"), ctx("7"))).status,
    ).toBe(401);
    expect(spy).not.toHaveBeenCalled();
  });

  it("GET repassa o histórico", async () => {
    bffResponds(200, { id: 7, decisions: [] });
    const res = await GET(new Request("http://localhost:3000/x"), ctx("7"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 7, decisions: [] });
  });

  it.each([
    ["500", () => bffResponds(500)],
    ["502", () => bffResponds(502)],
    [
      "falha de rede",
      () => jest.spyOn(global, "fetch").mockRejectedValue(new Error("x")),
    ],
  ])("%s do BFF vira 502", async (_name, prepare) => {
    prepare();
    expect((await POST(post(), ctx("7"))).status).toBe(502);
  });

  it("401 do BFF vira 401", async () => {
    bffResponds(401);
    expect(
      (await GET(new Request("http://localhost:3000/x"), ctx("7"))).status,
    ).toBe(401);
  });
});
