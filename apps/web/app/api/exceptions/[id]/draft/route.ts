import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { bffUrl } from "../../../../../lib/config";
import { COOKIE_TOKEN } from "../../../../../lib/sessao";

const ID = /^[1-9]\d{0,9}$/;

type Contexto = { params: Promise<{ id: string }> };

const resposta = (mensagem: string, status: number) =>
  NextResponse.json({ mensagem }, { status });

export async function GET(
  request: Request,
  { params }: Contexto,
): Promise<Response> {
  const { id } = await params;
  if (!ID.test(id)) return resposta("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return resposta("sessão expirada", 401);
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}/exceptions/${id}/draft`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
    });
  } catch {
    return resposta("serviço indisponível", 502);
  }
  if (bff.status === 401) return resposta("sessão expirada", 401);
  if (bff.status === 404) return resposta("exceção não encontrada", 404);
  if (bff.status === 429) return resposta("limite de minutas atingido", 429);
  if (!bff.ok || !bff.body) {
    await bff.body?.cancel();
    return resposta("serviço indisponível", 502);
  }
  return new Response(bff.body, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
