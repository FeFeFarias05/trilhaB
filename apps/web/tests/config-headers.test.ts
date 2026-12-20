import nextConfig from "../next.config";

describe("cabecalhos de seguranca", () => {
  it("aplica os cabecalhos a todos os caminhos", async () => {
    const regras = (await nextConfig.headers?.()) ?? [];
    expect(regras).toHaveLength(1);
    expect(regras[0].source).toBe("/:path*");
    const headers = Object.fromEntries(
      regras[0].headers.map((h) => [h.key, h.value]),
    );
    expect(headers).toEqual({
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
  });
});
