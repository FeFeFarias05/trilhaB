import { GET } from "../app/api/excecoes/[id]/minuta/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pedido = () => new Request("http://localhost:3000/api/excecoes/7/minuta");
const ambienteOriginal = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...ambienteOriginal, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = ambienteOriginal;
});

describe("rota da minuta", () => {
  it("repassa o texto do BFF em streaming com o token do cookie", async () => {
    const espiao = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("RASCUNHO parte"));
    const res = await GET(pedido(), ctx("7"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("RASCUNHO parte");
    const [url, init] = espiao.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://bff.test:3002/exceptions/7/draft");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer tok.en.x",
    );
  });

  it.each([
    [401, 401],
    [404, 404],
    [429, 429],
    [403, 502],
    [500, 502],
  ])("BFF %i vira %i", async (doBff, esperado) => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("x", { status: doBff }));
    expect((await GET(pedido(), ctx("7"))).status).toBe(esperado);
  });

  it("sem cookie 401 e id inválido 400, sem chamar o BFF; falha de rede 502", async () => {
    const espiao = jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("rede"));
    expect((await GET(pedido(), ctx("abc"))).status).toBe(400);
    cookie.value = undefined;
    expect((await GET(pedido(), ctx("7"))).status).toBe(401);
    expect(espiao).not.toHaveBeenCalled();
    cookie.value = "tok.en.x";
    expect((await GET(pedido(), ctx("7"))).status).toBe(502);
  });
});
