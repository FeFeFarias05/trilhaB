import type { NextResponse } from "next/server";
import { repassarPost, resposta } from "../../../../../lib/proxy";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) return resposta("requisição inválida", 400);
  return repassarPost(request, `/suggestions/${id}/decision`);
}
