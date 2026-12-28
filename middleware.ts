import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import type { UserType } from "@/types/domain.types";

const publicPaths = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];
const authPathPrefix = "/api/auth";
const signOutPath = "/signout";

type TokenPayload = { userType?: UserType; role?: string } | null;

function isPublic(pathname: string) {
  return publicPaths.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );
}

/** Admin Dashboard: only role ADMIN + userType SYSTEM_ADMIN */
function isSystemAdmin(token: TokenPayload) {
  return token?.role === "ADMIN" && token?.userType === "SYSTEM_ADMIN";
}

/** Landlord Overview flow: role USER + userType LANDLORD */
function isLandlord(token: TokenPayload) {
  return token?.role === "USER" && token?.userType === "LANDLORD";
}

export default withAuth(
  function middleware(req) {
    const pathname = req.nextUrl.pathname;
    if (pathname.startsWith(authPathPrefix)) return NextResponse.next();
    // The sign-out confirmation must open for anyone: a signed-in user to
    // leave, and a user whose session has just died, who has no valid token.
    if (pathname === signOutPath) return NextResponse.next();

    const token = req.nextauth.token as TokenPayload;
    const isAuthenticated =
      Boolean(req.nextauth.token?.sub) &&
      !(req.nextauth.token as { error?: string } | null)?.error;
    const userType = token?.userType;

    if (pathname === "/") {
      if (isSystemAdmin(token)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      if (isLandlord(token)) {
        // Let the home page resolve landlord's single Property Group and redirect to /:pgId/overview
        return NextResponse.next();
      }
      if (userType === "TENANT") {
        return NextResponse.redirect(new URL("/portal", req.url));
      }
      return NextResponse.redirect(new URL("/login", req.url));
    }

    if (isPublic(pathname) && isAuthenticated) {
      if (isSystemAdmin(token))
        return NextResponse.redirect(new URL("/dashboard", req.url));
      if (isLandlord(token))
        return NextResponse.redirect(new URL("/", req.url));
      if (userType === "TENANT")
        return NextResponse.redirect(new URL("/portal", req.url));
      // Authenticated but missing role metadata: allow auth page instead of /login <-> / loop.
      return NextResponse.next();
    }

    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
      if (!isAuthenticated || !isSystemAdmin(token))
        return NextResponse.redirect(new URL("/login", req.url));
    }

    // Tenants live at /portal. Without this check the catch-all below
    // redirected them on every path — including /portal itself.
    if (userType === "TENANT") {
      if (pathname === "/portal" || pathname.startsWith("/portal/")) {
        return NextResponse.next();
      }
      return NextResponse.redirect(new URL("/portal", req.url));
    }

    // A landlord or admin has no business in the tenant portal.
    if (pathname === "/portal" || pathname.startsWith("/portal/")) {
      if (isSystemAdmin(token)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      if (isLandlord(token)) {
        return NextResponse.redirect(new URL("/", req.url));
      }
    }

    return NextResponse.next();
  },
  {
    pages: { signIn: "/login" },
    callbacks: {
      authorized({ req, token }) {
        const pathname = req.nextUrl.pathname;
        if (pathname.startsWith(authPathPrefix)) return true;
        if (pathname === signOutPath) return true;
        if (isPublic(pathname)) return true;
        return !!token;
      },
    },
  },
);

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
