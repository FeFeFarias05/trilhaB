import { isIP } from "node:net";

export function ipDoCliente(headers: Headers): string | null {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return null;
  const encadeado = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const candidato = encadeado || headers.get("x-real-ip")?.trim();
  return candidato && isIP(candidato) ? candidato : null;
}
