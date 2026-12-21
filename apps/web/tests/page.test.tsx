import Home from "../app/page";

const cookiesMock = jest.fn();
const redirectMock = jest.fn((destination: string): never => {
  throw new Error(`REDIRECT:${destination}`);
});

jest.mock("next/headers", () => ({ cookies: () => cookiesMock() }));
jest.mock("next/navigation", () => ({
  redirect: (destination: string) => redirectMock(destination),
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

describe("Home", () => {
  it.each([
    "lixo",
    "a.%%%.c",
    `e30.${Buffer.from('{"role":"ROOT"}').toString("base64url")}.x`,
  ])("manda para /login?expired=1 com token ilegivel (%s)", async (token) => {
    cookiesMock.mockResolvedValue({ get: () => ({ value: token }) });
    await expect(Home({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "REDIRECT:/login?expired=1",
    );
  });

  it("manda para /login?expired=1 sem cookie", async () => {
    cookiesMock.mockResolvedValue({ get: () => undefined });
    await expect(Home({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "REDIRECT:/login?expired=1",
    );
  });
});
