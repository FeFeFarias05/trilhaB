import { GET } from "../app/api/exceptions/[id]/draft/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const request = () => new Request("http://localhost:3000/api/exceptions/7/draft");
const originalEnv = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...originalEnv, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = originalEnv;
});

describe("rota da minuta", () => {
  it("repassa o texto do BFF em streaming com o token do cookie", async () => {
    const spy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("RASCUNHO parte"));
    const res = await GET(request(), ctx("7"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("RASCUNHO parte");
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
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
  ])("BFF %i vira %i", async (fromBff, expected) => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("x", { status: fromBff }));
    expect((await GET(request(), ctx("7"))).status).toBe(expected);
  });

  it("sem cookie 401 e id inválido 400, sem chamar o BFF; falha de rede 502", async () => {
    const spy = jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("rede"));
    expect((await GET(request(), ctx("abc"))).status).toBe(400);
    cookie.value = undefined;
    expect((await GET(request(), ctx("7"))).status).toBe(401);
    expect(spy).not.toHaveBeenCalled();
    cookie.value = "tok.en.x";
    expect((await GET(request(), ctx("7"))).status).toBe(502);
  });
});
