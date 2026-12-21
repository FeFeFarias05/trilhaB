import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { bffUrl } from "./config";
import { sameOrigin } from "./origin";
import { COOKIE_TOKEN } from "./session";

const FORWARDED_STATUSES = [200, 201, 400, 403, 404, 409];
const MAX_SIZE = 4096;

export const errorResponse = (message: string, status: number) =>
  NextResponse.json({ message }, { status });

export async function forwardPost(
  request: Request,
  bffPath: string,
): Promise<NextResponse> {
  if (!sameOrigin(request.headers))
    return errorResponse("requisição recusada", 403);
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return errorResponse("requisição inválida", 415);
  }
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return errorResponse("sessão expirada", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_SIZE) {
    return errorResponse("requisição inválida", 413);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_SIZE)
    return errorResponse("requisição inválida", 413);
  try {
    JSON.parse(text);
  } catch {
    return errorResponse("requisição inválida", 400);
  }
  return callBff(bffPath, token, { method: "POST", body: text });
}

export async function callBff(
  path: string,
  token: string,
  init: { method: "GET" | "POST"; body?: string },
): Promise<NextResponse> {
  let bff: Response;
  try {
    bff = await fetch(`${bffUrl()}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        ...(init.body !== undefined && { "content-type": "application/json" }),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return errorResponse("serviço indisponível", 502);
  }
  if (bff.status === 401) return errorResponse("sessão expirada", 401);
  if (!FORWARDED_STATUSES.includes(bff.status))
    return errorResponse("serviço indisponível", 502);
  const body: unknown = await bff.json().catch(() => null);
  if (body === null) return errorResponse("serviço indisponível", 502);
  return NextResponse.json(body, { status: bff.status });
}
