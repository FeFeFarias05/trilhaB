import { POST } from "../app/api/contracts/[code]/ask/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (code: string) => ({ params: Promise.resolve({ code }) });
const request = (
  body = '{"question":"Qual o saldo?"}',
  headers: Record<string, string> = {},
) =>
  new Request("http://localhost:3000/api/contracts/C-002/ask", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: body,
  });
const originalEnv = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...originalEnv, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = originalEnv;
});

describe("rota de perguntas ao contrato", () => {
  it("repassa a pergunta e devolve o streaming do BFF", async () => {
    const spy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("Resposta"));
    const res = await POST(request(), ctx("C-002"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("Resposta");
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://bff.test:3002/contracts/C-002/ask");
    expect(init.body).toBe('{"question":"Qual o saldo?"}');
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer tok.en.x",
    );
  });

  it.each([
    [400, 400],
    [401, 401],
    [404, 404],
    [429, 429],
    [403, 502],
    [502, 502],
  ])("BFF %i vira %i", async (fromBff, expected) => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("x", { status: fromBff }));
    expect((await POST(request(), ctx("C-002"))).status).toBe(expected);
  });

  it("recusa outra origem, código inválido, sem cookie e corpo grande sem chamar o BFF", async () => {
    const spy = jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("rede"));
    expect(
      (
        await POST(
          request(undefined, { "sec-fetch-site": "cross-site" }),
          ctx("C-002"),
        )
      ).status,
    ).toBe(403);
    expect((await POST(request(), ctx("C-002;x"))).status).toBe(400);
    expect((await POST(request("x".repeat(5000)), ctx("C-002"))).status).toBe(
      413,
    );
    cookie.value = undefined;
    expect((await POST(request(), ctx("C-002"))).status).toBe(401);
    expect(spy).not.toHaveBeenCalled();
  });
});
