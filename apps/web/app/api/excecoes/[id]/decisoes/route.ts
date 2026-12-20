import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { bffUrl } from "../../../../../lib/config";
import { mesmaOrigem } from "../../../../../lib/origem";
import { COOKIE_TOKEN } from "../../../../../lib/sessao";

const ID = /^[1-9]\d{0,9}$/;
const REPASSADOS = [200, 201, 400, 403, 404, 409];
const TAMANHO_MAXIMO = 4096;

type Contexto = { params: Promise<{ id: string }> };

const resposta = (mensagem: string, status: number) => NextResponse.json({ mensagem }, { status });

async function lerToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_TOKEN)?.value;
}

async function chamarBff(
  id: string,
  token: string,
  init: { method: "GET" | "POST"; body?: string },
): Promise<NextResponse> {
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}/exceptions/${id}/decisions`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        ...(init.body !== undefined && { "content-type": "application/json" }),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return resposta("serviço indisponível", 502);
  }
  if (bff.status === 401) return resposta("sessão expirada", 401);
  if (!REPASSADOS.includes(bff.status)) return resposta("serviço indisponível", 502);
  const corpo: unknown = await bff.json().catch(() => null);
  if (corpo === null) return resposta("serviço indisponível", 502);
  return NextResponse.json(corpo, { status: bff.status });
}

export async function GET(_request: Request, { params }: Contexto): Promise<NextResponse> {
  const { id } = await params;
  if (!ID.test(id)) return resposta("requisição inválida", 400);
  const token = await lerToken();
  if (!token) return resposta("sessão expirada", 401);
  return chamarBff(id, token, { method: "GET" });
}

export async function POST(request: Request, { params }: Contexto): Promise<NextResponse> {
  if (!mesmaOrigem(request.headers)) return resposta("requisição recusada", 403);
  const { id } = await params;
  if (!ID.test(id)) return resposta("requisição inválida", 400);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return resposta("requisição inválida", 415);
  }
  const token = await lerToken();
  if (!token) return resposta("sessão expirada", 401);
  if (Number(request.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) {
    return resposta("requisição inválida", 413);
  }
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > TAMANHO_MAXIMO) return resposta("requisição inválida", 413);
  try {
    JSON.parse(texto);
  } catch {
    return resposta("requisição inválida", 400);
  }
  return chamarBff(id, token, { method: "POST", body: texto });
}
