import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";

import { isAllowedHost, secureCookie } from "utils/auth";
import { isAuthEnabled, isWebAccessPasswordEnabled } from "utils/env";
import { isWebAccessAuthorized } from "utils/web-auth";

const authEnabled = isAuthEnabled();
const authSecret = process.env.NEXTAUTH_SECRET || process.env.HOMEPAGE_AUTH_SECRET;

function isPrivateCacheActive() {
  return authEnabled || isWebAccessPasswordEnabled();
}

// Prerendered pages carry `s-maxage`, and the dashboard HTML embeds the service and
// bookmark inventory. Without this, a CDN or caching reverse proxy in front of Homepage
// would store an authenticated response and serve it to anonymous visitors.
function withPrivateCache(res) {
  if (isPrivateCacheActive()) {
    res.headers.set("Cache-Control", "private, no-store");
  }
  return res;
}

function isPublicWebAccessPath(pathname) {
  return (
    pathname === "/api/healthcheck" ||
    pathname === "/api/config/custom.css" ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/editor/assets/wallpaper/")
  );
}

export async function proxy(req) {
  if (!isAllowedHost(req.headers.get("host"))) {
    return NextResponse.json({ error: "Host validation failed. See logs for more details." }, { status: 400 });
  }

  const { pathname, search } = new URL(req.url);

  if (isWebAccessPasswordEnabled() && !isPublicWebAccessPath(pathname)) {
    const webAuthorized = await isWebAccessAuthorized(req);
    if (!webAuthorized) {
      if (pathname.startsWith("/api/")) {
        return withPrivateCache(NextResponse.json({ error: "Unauthorized" }, { status: 401 }));
      }
      // For page routes like "/", allow SSR to render the centered login screen without loading private data.
      return withPrivateCache(NextResponse.next());
    }
  }

  const isPublicAuthPath =
    pathname.startsWith("/api/healthcheck") ||
    pathname === "/api/config/custom.css" ||
    pathname.startsWith("/api/editor/assets/wallpaper/");

  if (authEnabled && !isPublicAuthPath) {
    // The MCP API handler authorizes both bearer tokens and Homepage sessions.
    if (pathname === "/api/mcp") {
      return withPrivateCache(NextResponse.next());
    }

    const token = await getToken({ req, secret: authSecret, secureCookie: secureCookie() });
    if (!token) {
      const signInUrl = new URL("/auth/signin", req.url);
      // Same-origin by construction, so this cannot be used as an open redirect
      signInUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return withPrivateCache(NextResponse.redirect(signInUrl));
    }
  }

  return withPrivateCache(NextResponse.next());
}

export const config = {
  // Protect all app and API routes; allow Next.js internals, public assets, auth pages, and NextAuth endpoints.
  matcher: [
    "/",
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|manifest.json|sitemap.xml|icons/|api/auth|auth/).*)",
  ],
};
