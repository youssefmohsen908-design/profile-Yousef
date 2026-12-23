// A fresh nonce per page: only the site's own scripts can run, injected inline scripts are blocked.
import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
    const dev = process.env.NODE_ENV !== "production";
    const nonce = btoa(crypto.randomUUID());
    const csp = [
        "default-src 'self'", `script-src 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
        "img-src 'self' https: data:", "media-src 'self' https:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
    ].join("; ");
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("x-lang", request.nextUrl.pathname === "/ar" ? "ar" : "en");
    headers.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
}
export const config = { matcher: ["/((?!api|_next/static|_next/image|images|favicon.ico|robots.txt|sitemap.xml).*)"] };