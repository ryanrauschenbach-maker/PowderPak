// Gate all dashboard routes behind NextAuth session
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const PUBLIC = new Set(["/", "/signin", "/api/auth", "/api/auth/callback/google", "/_next", "/favicon.ico"]);

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  // Allow NextAuth routes + the redirect-shim index
  if (PUBLIC.has(pathname) || pathname.startsWith("/api/auth") || pathname.startsWith("/_next")) {
    return NextResponse.next();
  }
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token) {
    const url = new URL("/", req.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|signin).*)"]
};
