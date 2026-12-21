import type { NextResponse } from "next/server";
import { forwardPost, errorResponse } from "../../../../../lib/proxy";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) return errorResponse("requisição inválida", 400);
  return forwardPost(request, `/suggestions/${id}/decision`);
}
