import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { bffUrl } from "../../../../../lib/config";
import { COOKIE_TOKEN } from "../../../../../lib/session";

const ID = /^[1-9]\d{0,9}$/;

type Context = { params: Promise<{ id: string }> };

const errorResponse = (message: string, status: number) =>
  NextResponse.json({ message }, { status });

export async function GET(
  request: Request,
  { params }: Context,
): Promise<Response> {
  const { id } = await params;
  if (!ID.test(id)) return errorResponse("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return errorResponse("sessão expirada", 401);
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}/exceptions/${id}/draft`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
    });
  } catch {
    return errorResponse("serviço indisponível", 502);
  }
  if (bff.status === 401) return errorResponse("sessão expirada", 401);
  if (bff.status === 404) return errorResponse("exceção não encontrada", 404);
  if (bff.status === 429) return errorResponse("limite de minutas atingido", 429);
  if (!bff.ok || !bff.body) {
    await bff.body?.cancel();
    return errorResponse("serviço indisponível", 502);
  }
  return new Response(bff.body, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
