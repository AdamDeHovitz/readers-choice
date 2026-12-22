import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { isRowId } from "@readers-choice/core/row-id";

/** Club and meeting ids in page URLs, e.g. /book-clubs/<id>/schedule. */
const ID_SEGMENT = /^\/(?:book-clubs|meetings)\/([^/]+)/;

export default auth((req) => {
  const { pathname } = req.nextUrl;
  // Check for a user, not just `req.auth`: next-auth can put an error there.
  const signedIn = !!req.auth?.user;

  // Public routes that don't require authentication
  const publicRoutes = [
    "/",
    "/login",
    "/browse",
    "/book-clubs",
    "/privacy",
    "/demo",
  ];
  const isPublicRoute =
    publicRoutes.some(
      (route) => pathname === route || pathname.startsWith(route + "/")
    ) || pathname.startsWith("/join/");

  // API routes and static files - always allow
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico")
  ) {
    return NextResponse.next();
  }

  // A malformed id can't match any row, and Postgres rejects it outright,
  // so answer with the 404 page before any page queries run.
  const id = ID_SEGMENT.exec(pathname)?.[1];
  if (id !== undefined && !isRowId(id)) {
    return NextResponse.rewrite(new URL("/not-found", req.nextUrl.origin), {
      status: 404,
    });
  }

  // If not authenticated and trying to access protected route, redirect to login
  if (!signedIn && !isPublicRoute) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    // Keep the query: the OAuth consent screen's request lives in it.
    loginUrl.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  // If authenticated and trying to access login, redirect to dashboard
  if (signedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth API routes)
     * - api/calendar (calendar feeds, authorized by the token in the URL)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, icon, apple-icon, manifest.webmanifest (app metadata,
     *   which browsers and home screens fetch without a session)
     * - .well-known (OAuth metadata that MCP clients fetch without a session)
     */
    "/((?!api/auth|api/calendar|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|\\.well-known/).*)",
  ],
};
