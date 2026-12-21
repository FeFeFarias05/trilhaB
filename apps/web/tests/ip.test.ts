import { clientIp } from "../lib/ip";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("ipDoCliente", () => {
  it("devolve nulo sem TRUST_PROXY_HEADERS", () => {
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.5" }))).toBeNull();
  });

  it("usa x-real-ip quando nao ha x-forwarded-for", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.5" }))).toBe(
      "203.0.113.5",
    );
  });

  it("ignora x-real-ip invalido", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(clientIp(new Headers({ "x-real-ip": "nao-e-ip" }))).toBeNull();
  });
});
