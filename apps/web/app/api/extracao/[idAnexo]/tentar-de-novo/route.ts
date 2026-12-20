import type { NextResponse } from "next/server";
import { repassarPost, resposta } from "../../../../../lib/proxy";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ idAnexo: string }> },
): Promise<NextResponse> {
  const { idAnexo } = await params;
  if (!/^[A-Za-z0-9-]{1,60}$/.test(idAnexo))
    return resposta("requisição inválida", 400);
  return repassarPost(request, `/extraction/documents/${idAnexo}/retry`);
}
