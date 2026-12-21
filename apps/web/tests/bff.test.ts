import { fetchBff, fetchWorkspace } from "../lib/bff";

const cookiesMock = jest.fn();
const redirectMock = jest.fn((destination: string): never => {
  throw new Error(`REDIRECT:${destination}`);
});

jest.mock("next/headers", () => ({ cookies: () => cookiesMock() }));
jest.mock("next/navigation", () => ({
  redirect: (destination: string) => redirectMock(destination),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const originalEnv = { ...process.env };

beforeEach(() => {
  process.env = { ...originalEnv, BFF_URL: "http://bff.test:3002" };
  cookiesMock.mockResolvedValue({
    get: (name: string) =>
      name === "trilha_token" ? { value: "tok" } : undefined,
  });
});

afterAll(() => {
  process.env = originalEnv;
});

describe("buscarBff", () => {
  it("envia o Bearer, sem cache e com timeout, e devolve os dados", async () => {
    const call = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify([{ id: 1 }]), { status: 200 }),
      );
    const result = await fetchBff("/exceptions");
    const [url, init] = call.mock.calls[0];
    expect(url).toBe("http://bff.test:3002/exceptions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer tok");
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(result).toEqual({ ok: true, data: [{ id: 1 }] });
  });

  it("manda para /login sem cookie, sem chamar o BFF", async () => {
    cookiesMock.mockResolvedValue({ get: () => undefined });
    const call = jest.spyOn(global, "fetch");
    await expect(fetchBff("/exceptions")).rejects.toThrow("REDIRECT:/login");
    expect(call).not.toHaveBeenCalled();
  });

  it("manda para /login?expired=1 quando o BFF responde 401", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}", { status: 401 }));
    await expect(fetchBff("/pending-items")).rejects.toThrow(
      "REDIRECT:/login?expired=1",
    );
  });

  it.each([502, 500, 403])(
    "devolve erro generico para status %s",
    async (status) => {
      jest
        .spyOn(global, "fetch")
        .mockResolvedValue(new Response("{}", { status }));
      expect(await fetchBff("/exceptions")).toEqual({ ok: false });
    },
  );

  it("devolve erro generico quando a rede falha", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await fetchBff("/exceptions")).toEqual({ ok: false });
  });

  it("devolve erro generico quando o corpo nao e uma lista", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response('{"a":1}', { status: 200 }));
    expect(await fetchBff("/exceptions")).toEqual({ ok: false });
  });
});

describe("404 fora do workspace", () => {
  it("lista com 404 vira falha, não página ausente", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}", { status: 404 }));
    expect(await fetchBff("/exceptions")).toEqual({ ok: false });
  });
});

describe("buscarWorkspace", () => {
  it("devolve o workspace, 404 vira notFound e resposta inválida vira null", async () => {
    const workspace = { exception: { id: 7 }, timeline: {} };
    const spy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response(JSON.stringify(workspace)));
    expect(await fetchWorkspace("7")).toEqual(workspace);
    expect((spy.mock.calls[0] as [string])[0]).toBe(
      "http://bff.test:3002/exceptions/7/workspace",
    );
    spy.mockResolvedValue(new Response("{}", { status: 404 }));
    await expect(fetchWorkspace("7")).rejects.toThrow("NOT_FOUND");
    spy.mockResolvedValue(new Response(JSON.stringify({ exception: {} })));
    expect(await fetchWorkspace("7")).toBeNull();
  });
});
