import { NextResponse } from "next/server";
import { bffUrl, secureCookie } from "../../../lib/config";
import { clientIp } from "../../../lib/ip";
import { sameOrigin } from "../../../lib/origin";
import { COOKIE_TOKEN, SESSION_DURATION_SECONDS } from "../../../lib/session";

const errorResponse = (message: string, status: number) =>
  NextResponse.json({ message }, { status });

export async function POST(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request.headers))
    return errorResponse("requisição recusada", 403);
  const base = bffUrl();
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return errorResponse("requisição inválida", 415);
  }
  const body: unknown = await request.json().catch(() => null);
  const { email, password } = (body ?? {}) as {
    email?: unknown;
    password?: unknown;
  };
  if (typeof email !== "string" || typeof password !== "string") {
    return errorResponse("requisição inválida", 400);
  }
  if (email.length > 254 || password.length > 128)
    return errorResponse("requisição inválida", 400);

  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const ip = clientIp(request.headers);
  if (ip) headers["x-forwarded-for"] = ip;

  let bff: Response;
  try {
    bff = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return errorResponse("serviço indisponível", 502);
  }

  if (bff.status === 401 || bff.status === 400)
    return errorResponse("credenciais inválidas", 401);
  if (bff.status === 429) return errorResponse("muitas tentativas", 429);
  if (!bff.ok) return errorResponse("serviço indisponível", 502);

  const data: unknown = await bff.json().catch(() => null);
  const token = (data as { accessToken?: unknown } | null)?.accessToken;
  if (typeof token !== "string" || !token)
    return errorResponse("serviço indisponível", 502);

  const success = NextResponse.json({ ok: true });
  success.cookies.set(COOKIE_TOKEN, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie(),
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
  return success;
}
