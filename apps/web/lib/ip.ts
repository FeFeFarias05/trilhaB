import { isIP } from "node:net";

export function clientIp(headers: Headers): string | null {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return null;
  const chained = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const candidate = chained || headers.get("x-real-ip")?.trim();
  return candidate && isIP(candidate) ? candidate : null;
}
