import { POST } from "../app/api/contratos/[cd]/perguntar/route";

const cookie = { value: "tok.en.x" as string | undefined };

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));

const ctx = (cd: string) => ({ params: Promise.resolve({ cd }) });
const pedido = (
  corpo = '{"question":"Qual o saldo?"}',
  headers: Record<string, string> = {},
) =>
  new Request("http://localhost:3000/api/contratos/C-002/perguntar", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: corpo,
  });
const ambienteOriginal = { ...process.env };

beforeEach(() => {
  cookie.value = "tok.en.x";
  process.env = { ...ambienteOriginal, BFF_URL: "http://bff.test:3002" };
});

afterAll(() => {
  process.env = ambienteOriginal;
});

describe("rota de perguntas ao contrato", () => {
  it("repassa a pergunta e devolve o streaming do BFF", async () => {
    const espiao = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("Resposta"));
    const res = await POST(pedido(), ctx("C-002"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("Resposta");
    const [url, init] = espiao.mock.calls[0] as [string, RequestInit];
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
  ])("BFF %i vira %i", async (doBff, esperado) => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("x", { status: doBff }));
    expect((await POST(pedido(), ctx("C-002"))).status).toBe(esperado);
  });

  it("recusa outra origem, código inválido, sem cookie e corpo grande sem chamar o BFF", async () => {
    const espiao = jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("rede"));
    expect(
      (
        await POST(
          pedido(undefined, { "sec-fetch-site": "cross-site" }),
          ctx("C-002"),
        )
      ).status,
    ).toBe(403);
    expect((await POST(pedido(), ctx("C-002;x"))).status).toBe(400);
    expect((await POST(pedido("x".repeat(5000)), ctx("C-002"))).status).toBe(
      413,
    );
    cookie.value = undefined;
    expect((await POST(pedido(), ctx("C-002"))).status).toBe(401);
    expect(espiao).not.toHaveBeenCalled();
  });
});
