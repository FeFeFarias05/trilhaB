import { cookies } from "next/headers";
import { bffUrl } from "../../../../../lib/config";
import { mesmaOrigem } from "../../../../../lib/origem";
import { resposta } from "../../../../../lib/proxy";
import { COOKIE_TOKEN } from "../../../../../lib/sessao";

const CODIGO = /^[A-Za-z0-9_-]{1,30}$/;
const TAMANHO_MAXIMO = 4096;

type Contexto = { params: Promise<{ cd: string }> };

const MENSAGENS: Record<number, [string, number]> = {
  400: ["pergunta inválida", 400],
  401: ["sessão expirada", 401],
  404: ["contrato não encontrado", 404],
  429: ["limite de perguntas atingido", 429],
};

export async function POST(
  request: Request,
  { params }: Contexto,
): Promise<Response> {
  const { cd } = await params;
  if (!mesmaOrigem(request.headers))
    return resposta("requisição recusada", 403);
  if (!CODIGO.test(cd)) return resposta("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return resposta("sessão expirada", 401);
  if (Number(request.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO)
    return resposta("requisição inválida", 413);
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > TAMANHO_MAXIMO)
    return resposta("requisição inválida", 413);
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}/contracts/${cd}/ask`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: texto,
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
    });
  } catch {
    return resposta("serviço indisponível", 502);
  }
  if (!bff.ok || !bff.body) {
    await bff.body?.cancel();
    const [mensagem, status] = MENSAGENS[bff.status] ?? [
      "assistente indisponível",
      502,
    ];
    return resposta(mensagem, status);
  }
  return new Response(bff.body, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
