import { NextResponse } from "next/server";
import { cookieSeguro } from "../../../lib/config";
import { mesmaOrigem } from "../../../lib/origem";
import { COOKIE_TOKEN } from "../../../lib/sessao";

export async function POST(request: Request): Promise<NextResponse> {
  if (!mesmaOrigem(request.headers)) {
    return NextResponse.json(
      { mensagem: "requisição recusada" },
      { status: 403 },
    );
  }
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
