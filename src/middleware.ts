import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/jwt";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/settings",
  "/writing",
  "/speaking",
  "/documents",
  "/notebook",
  "/calibration",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  // Optimistic cookie-presence check in Edge Middleware; full HMAC JWT + DB
  // verification is enforced in Node.js by (app)/layout.tsx and /api/* routes.
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/settings/:path*",
    "/writing/:path*",
    "/speaking/:path*",
    "/documents/:path*",
    "/notebook/:path*",
    "/calibration/:path*",
  ],
};
