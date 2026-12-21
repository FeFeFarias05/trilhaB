import { NextResponse } from "next/server";
import { secureCookie } from "../../../lib/config";
import { sameOrigin } from "../../../lib/origin";
import { COOKIE_TOKEN } from "../../../lib/session";

export async function POST(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request.headers)) {
    return NextResponse.json(
      { message: "requisição recusada" },
      { status: 403 },
    );
  }
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(COOKIE_TOKEN, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie(),
    path: "/",
    maxAge: 0,
  });
  return response;
}
