import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_TOKEN } from "./lib/session";

export function proxy(request: NextRequest): NextResponse {
  const { pathname, searchParams } = request.nextUrl;
  const authenticated = request.cookies.has(COOKIE_TOKEN);

  if (pathname === "/login") {
    if (!authenticated) return NextResponse.next();
    if (searchParams.get("expired") === "1") {
      const response = NextResponse.next();
      response.cookies.delete(COOKIE_TOKEN);
      return response;
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return authenticated ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
};
