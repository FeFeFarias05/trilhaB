import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { chamarBff, repassarPost, resposta } from "../../../../../lib/proxy";
import { COOKIE_TOKEN } from "../../../../../lib/sessao";

const ID = /^[1-9]\d{0,9}$/;

type Contexto = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  { params }: Contexto,
): Promise<NextResponse> {
  const { id } = await params;
  if (!ID.test(id)) return resposta("requisição inválida", 400);
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return resposta("sessão expirada", 401);
  return chamarBff(`/exceptions/${id}/decisions`, token, { method: "GET" });
}

export async function POST(
  request: Request,
  { params }: Contexto,
): Promise<NextResponse> {
  const { id } = await params;
  if (!ID.test(id)) return resposta("requisição inválida", 400);
  return repassarPost(request, `/exceptions/${id}/decisions`);
}
