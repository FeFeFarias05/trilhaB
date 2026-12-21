import type { NextResponse } from "next/server";
import { forwardPost, errorResponse } from "../../../../../lib/proxy";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attachmentId: string }> },
): Promise<NextResponse> {
  const { attachmentId } = await params;
  if (!/^[A-Za-z0-9-]{1,60}$/.test(attachmentId))
    return errorResponse("requisição inválida", 400);
  return forwardPost(request, `/extraction/documents/${attachmentId}/retry`);
}
