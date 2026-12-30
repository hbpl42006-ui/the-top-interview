import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { can, isStaff, isSuperAdmin, type Capability } from "@/lib/admin/roles";

const { auth } = NextAuth(authConfig);

/** Staff pages that require specific capabilities. Direct URLs return 403 otherwise. */
const STAFF_GUARDS: { prefix: string; needs: Capability[] }[] = [
  { prefix: "/staff/comments", needs: ["moderation"] },
  { prefix: "/staff/highlights", needs: ["content.publish"] },
  { prefix: "/staff/taxonomy", needs: ["taxonomy"] },
  { prefix: "/staff/podcasts", needs: ["podcasts", "media.view"] },
  { prefix: "/staff/videos", needs: ["videos", "videos.view", "media.view"] },
  { prefix: "/staff/media", needs: ["library"] },
  { prefix: "/staff/submissions", needs: ["submissions"] },
  { prefix: "/staff/content", needs: ["content.view", "content.write"] },
];

// Next.js 16 renamed the "middleware" file convention to "proxy".
export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const session = req.auth;
  const isLoginPage = pathname === "/admin/login" || pathname === "/staff/login";
  const isPasswordPage = pathname === "/staff/password";
  const isLoggedIn = Boolean(session?.user && session.accessToken && !session.expired);

  if (isLoginPage) return NextResponse.next();

  // Require authentication for /admin and /staff.
  if (!isLoggedIn) {
    const loginUrl = new URL("/admin/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const role = session?.user?.role;
  if (!isStaff(role)) {
    return NextResponse.rewrite(new URL("/forbidden", req.url), { status: 403 });
  }

  // Force password change before opening any panel page.
  if (session?.user?.mustChangePassword && !isPasswordPage) {
    return NextResponse.redirect(new URL("/staff/password", req.url));
  }

  // /admin is strictly for Super Admins. Anyone else receives HTTP 403.
  if (pathname.startsWith("/admin") && !isSuperAdmin(role)) {
    return NextResponse.rewrite(new URL("/forbidden", req.url), { status: 403 });
  }

  // Enforce role access on restricted /staff URLs with HTTP 403.
  if (pathname.startsWith("/staff") && !isPasswordPage) {
    const guard = STAFF_GUARDS.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`));
    if (guard && !can(role, ...guard.needs)) {
      return NextResponse.rewrite(new URL("/forbidden", req.url), { status: 403 });
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*"],
};
