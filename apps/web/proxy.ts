import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_TOKEN } from "./lib/sessao";

export function proxy(request: NextRequest): NextResponse {
  const { pathname, searchParams } = request.nextUrl;
  const autenticado = request.cookies.has(COOKIE_TOKEN);

  if (pathname === "/login") {
    if (!autenticado) return NextResponse.next();
    if (searchParams.get("expirou") === "1") {
      const resposta = NextResponse.next();
      resposta.cookies.delete(COOKIE_TOKEN);
      return resposta;
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return autenticado ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
};
