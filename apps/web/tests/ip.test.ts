import { ipDoCliente } from "../lib/ip";

const ambienteOriginal = { ...process.env };

afterEach(() => {
  process.env = { ...ambienteOriginal };
});

describe("ipDoCliente", () => {
  it("devolve nulo sem TRUST_PROXY_HEADERS", () => {
    expect(ipDoCliente(new Headers({ "x-real-ip": "203.0.113.5" }))).toBeNull();
  });

  it("usa x-real-ip quando nao ha x-forwarded-for", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(ipDoCliente(new Headers({ "x-real-ip": "203.0.113.5" }))).toBe(
      "203.0.113.5",
    );
  });

  it("ignora x-real-ip invalido", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(ipDoCliente(new Headers({ "x-real-ip": "nao-e-ip" }))).toBeNull();
  });
});
