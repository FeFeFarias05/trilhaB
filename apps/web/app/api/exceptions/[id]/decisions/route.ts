import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { callBff, forwardPost, errorResponse } from "../../../../../lib/proxy";
import { COOKIE_TOKEN } from "../../../../../lib/session";

const ID = /^[1-9]\d{0,9}$/;

type Context = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  { params }: Context,
): Promise<NextResponse> {
  const { id } = await params;
  if (!ID.test(id)) return errorResponse("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return errorResponse("sessão expirada", 401);
  return callBff(`/exceptions/${id}/decisions`, token, { method: "GET" });
}

export async function POST(
  request: Request,
  { params }: Context,
): Promise<NextResponse> {
  const { id } = await params;
  if (!ID.test(id)) return errorResponse("requisição inválida", 400);
  return forwardPost(request, `/exceptions/${id}/decisions`);
}
