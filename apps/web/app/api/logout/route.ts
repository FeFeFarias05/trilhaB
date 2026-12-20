import { NextResponse } from "next/server";
import { cookieSeguro } from "../../../lib/config";
import { COOKIE_TOKEN } from "../../../lib/sessao";

export async function POST(): Promise<NextResponse> {
  const resposta = new NextResponse(null, { status: 204 });
  resposta.cookies.set(COOKIE_TOKEN, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSeguro(),
    path: "/",
    maxAge: 0,
  });
  return resposta;
}
