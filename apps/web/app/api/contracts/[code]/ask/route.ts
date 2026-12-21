import { cookies } from "next/headers";
import { bffUrl } from "../../../../../lib/config";
import { sameOrigin } from "../../../../../lib/origin";
import { errorResponse } from "../../../../../lib/proxy";
import { COOKIE_TOKEN } from "../../../../../lib/session";

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,30}$/;
const MAX_SIZE = 4096;

type Context = { params: Promise<{ code: string }> };

const MESSAGES: Record<number, [string, number]> = {
  400: ["pergunta inválida", 400],
  401: ["sessão expirada", 401],
  404: ["contrato não encontrado", 404],
  429: ["limite de perguntas atingido", 429],
};

export async function POST(
  request: Request,
  { params }: Context,
): Promise<Response> {
  const { code } = await params;
  if (!sameOrigin(request.headers))
    return errorResponse("requisição recusada", 403);
  if (!CODE_PATTERN.test(code)) return errorResponse("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return errorResponse("sessão expirada", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_SIZE)
    return errorResponse("requisição inválida", 413);
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_SIZE)
    return errorResponse("requisição inválida", 413);
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}/contracts/${code}/ask`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: text,
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
    });
  } catch {
    return errorResponse("serviço indisponível", 502);
  }
  if (!bff.ok || !bff.body) {
    await bff.body?.cancel();
    const [message, status] = MESSAGES[bff.status] ?? [
      "assistente indisponível",
      502,
    ];
    return errorResponse(message, status);
  }
  return new Response(bff.body, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
