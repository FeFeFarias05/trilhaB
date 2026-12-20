import { buscarBff, buscarWorkspace } from "../lib/bff";

const cookiesMock = jest.fn();
const redirectMock = jest.fn((destino: string): never => {
  throw new Error(`REDIRECT:${destino}`);
});

jest.mock("next/headers", () => ({ cookies: () => cookiesMock() }));
jest.mock("next/navigation", () => ({
  redirect: (destino: string) => redirectMock(destino),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const ambienteOriginal = { ...process.env };

beforeEach(() => {
  process.env = { ...ambienteOriginal, BFF_URL: "http://bff.test:3002" };
  cookiesMock.mockResolvedValue({
    get: (nome: string) =>
      nome === "trilha_token" ? { value: "tok" } : undefined,
  });
});

afterAll(() => {
  process.env = ambienteOriginal;
});

describe("buscarBff", () => {
  it("envia o Bearer, sem cache e com timeout, e devolve os dados", async () => {
    const chamada = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify([{ id: 1 }]), { status: 200 }),
      );
    const resultado = await buscarBff("/exceptions");
    const [url, init] = chamada.mock.calls[0];
    expect(url).toBe("http://bff.test:3002/exceptions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer tok");
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(resultado).toEqual({ ok: true, dados: [{ id: 1 }] });
  });

  it("manda para /login sem cookie, sem chamar o BFF", async () => {
    cookiesMock.mockResolvedValue({ get: () => undefined });
    const chamada = jest.spyOn(global, "fetch");
    await expect(buscarBff("/exceptions")).rejects.toThrow("REDIRECT:/login");
    expect(chamada).not.toHaveBeenCalled();
  });

  it("manda para /login?expirou=1 quando o BFF responde 401", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}", { status: 401 }));
    await expect(buscarBff("/pendencias")).rejects.toThrow(
      "REDIRECT:/login?expirou=1",
    );
  });

  it.each([502, 500, 403])(
    "devolve erro generico para status %s",
    async (status) => {
      jest
        .spyOn(global, "fetch")
        .mockResolvedValue(new Response("{}", { status }));
      expect(await buscarBff("/exceptions")).toEqual({ ok: false });
    },
  );

  it("devolve erro generico quando a rede falha", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await buscarBff("/exceptions")).toEqual({ ok: false });
  });

  it("devolve erro generico quando o corpo nao e uma lista", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response('{"a":1}', { status: 200 }));
    expect(await buscarBff("/exceptions")).toEqual({ ok: false });
  });
});

describe("404 fora do workspace", () => {
  it("lista com 404 vira falha, não página ausente", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}", { status: 404 }));
    expect(await buscarBff("/exceptions")).toEqual({ ok: false });
  });
});

describe("buscarWorkspace", () => {
  it("devolve o workspace, 404 vira notFound e resposta inválida vira null", async () => {
    const workspace = { excecao: { id: 7 }, linhaDoTempo: {} };
    const espiao = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response(JSON.stringify(workspace)));
    expect(await buscarWorkspace("7")).toEqual(workspace);
    expect((espiao.mock.calls[0] as [string])[0]).toBe(
      "http://bff.test:3002/exceptions/7/workspace",
    );
    espiao.mockResolvedValue(new Response("{}", { status: 404 }));
    await expect(buscarWorkspace("7")).rejects.toThrow("NOT_FOUND");
    espiao.mockResolvedValue(new Response(JSON.stringify({ excecao: {} })));
    expect(await buscarWorkspace("7")).toBeNull();
  });
});
