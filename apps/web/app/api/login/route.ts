import { NextResponse } from "next/server";
import { bffUrl, cookieSeguro } from "../../../lib/config";
import { ipDoCliente } from "../../../lib/ip";
import { mesmaOrigem } from "../../../lib/origem";
import { COOKIE_TOKEN, DURACAO_SESSAO_SEGUNDOS } from "../../../lib/sessao";

const resposta = (mensagem: string, status: number) =>
  NextResponse.json({ mensagem }, { status });

export async function POST(request: Request): Promise<NextResponse> {
  if (!mesmaOrigem(request.headers))
    return resposta("requisição recusada", 403);
  const base = bffUrl();
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return resposta("requisição inválida", 415);
  }
  const corpo: unknown = await request.json().catch(() => null);
  const { email, senha } = (corpo ?? {}) as {
    email?: unknown;
    senha?: unknown;
  };
  if (typeof email !== "string" || typeof senha !== "string") {
    return resposta("requisição inválida", 400);
  }
  if (email.length > 254 || senha.length > 128)
    return resposta("requisição inválida", 400);

  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const ip = ipDoCliente(request.headers);
  if (ip) headers["x-forwarded-for"] = ip;

  let bff: Response;
  try {
    bff = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, senha }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return resposta("serviço indisponível", 502);
  }

  if (bff.status === 401 || bff.status === 400)
    return resposta("credenciais inválidas", 401);
  if (bff.status === 429) return resposta("muitas tentativas", 429);
  if (!bff.ok) return resposta("serviço indisponível", 502);

  const dados: unknown = await bff.json().catch(() => null);
  const token = (dados as { accessToken?: unknown } | null)?.accessToken;
  if (typeof token !== "string" || !token)
    return resposta("serviço indisponível", 502);

  const sucesso = NextResponse.json({ ok: true });
  sucesso.cookies.set(COOKIE_TOKEN, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSeguro(),
    path: "/",
    maxAge: DURACAO_SESSAO_SEGUNDOS,
  });
  return sucesso;
}
