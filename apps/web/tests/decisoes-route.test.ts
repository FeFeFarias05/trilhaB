import { GET, POST } from "../app/api/excecoes/[id]/decisoes/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const corpo = { acao: "APROVAR", statusEsperado: "ABERTA" };
const post = (
  headers: Record<string, string> = {},
  body: string = JSON.stringify(corpo),
) =>
  new Request("http://localhost:3000/api/excecoes/7/decisoes", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });

const ambienteOriginal = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...ambienteOriginal, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = ambienteOriginal;
});

const responderBff = (status: number, dados: unknown = { ok: true }) =>
  jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(dados), { status }));

describe("rota de decisões", () => {
  it("POST repassa corpo e token do cookie para o BFF", async () => {
    const espiao = responderBff(201, { id: 7, status: "APROVADA" });
    const res = await POST(post(), ctx("7"));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 7, status: "APROVADA" });
    const [url, init] = espiao.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://bff.test:3002/exceptions/7/decisions");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify(corpo));
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer tok.en.x",
    );
  });

  it.each([400, 403, 404, 409])("POST repassa %i do BFF", async (status) => {
    responderBff(status, { message: "m" });
    const res = await POST(post(), ctx("7"));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ message: "m" });
  });

  it("POST de outra origem recebe 403 sem chamar o BFF", async () => {
    const espiao = jest.spyOn(global, "fetch");
    expect(
      (await POST(post({ "sec-fetch-site": "cross-site" }), ctx("7"))).status,
    ).toBe(403);
    expect(espiao).not.toHaveBeenCalled();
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
  ])("%s é recusado sem chamar o BFF", async (_nome, chamar, status) => {
    const espiao = jest.spyOn(global, "fetch");
    expect((await chamar()).status).toBe(status);
    expect(espiao).not.toHaveBeenCalled();
  });

  it("POST sem cookie responde 401 sem ler o corpo", async () => {
    cookie.value = undefined;
    const requisicao = post();
    const espiao = jest.spyOn(requisicao, "text");
    expect((await POST(requisicao, ctx("7"))).status).toBe(401);
    expect(espiao).not.toHaveBeenCalled();
  });

  it("content-length acima do limite responde 413 sem ler o corpo", async () => {
    const requisicao = post({ "content-length": "100000" });
    const espiao = jest.spyOn(requisicao, "text");
    expect((await POST(requisicao, ctx("7"))).status).toBe(413);
    expect(espiao).not.toHaveBeenCalled();
  });

  it("corpo com muitos bytes multibyte responde 413", async () => {
    const corpoGrande = JSON.stringify({ c: "é".repeat(2100) });
    expect((await POST(post({}, corpoGrande), ctx("7"))).status).toBe(413);
  });

  it("sem cookie responde 401 sem chamar o BFF", async () => {
    cookie.value = undefined;
    const espiao = jest.spyOn(global, "fetch");
    expect(
      (await GET(new Request("http://localhost:3000/x"), ctx("7"))).status,
    ).toBe(401);
    expect(espiao).not.toHaveBeenCalled();
  });

  it("GET repassa o histórico", async () => {
    responderBff(200, { id: 7, decisoes: [] });
    const res = await GET(new Request("http://localhost:3000/x"), ctx("7"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 7, decisoes: [] });
  });

  it.each([
    ["500", () => responderBff(500)],
    ["502", () => responderBff(502)],
    [
      "falha de rede",
      () => jest.spyOn(global, "fetch").mockRejectedValue(new Error("x")),
    ],
  ])("%s do BFF vira 502", async (_nome, preparar) => {
    preparar();
    expect((await POST(post(), ctx("7"))).status).toBe(502);
  });

  it("401 do BFF vira 401", async () => {
    responderBff(401);
    expect(
      (await GET(new Request("http://localhost:3000/x"), ctx("7"))).status,
    ).toBe(401);
  });
});
