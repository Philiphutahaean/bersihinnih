import { NextRequest, NextResponse } from "next/server";
import { isAdminHostname, isPublicProductionHostname } from "@/lib/host";

const STATIC_FILE_RE = /\.(?:ico|png|jpg|jpeg|webp|svg|gif|css|js|map|txt|xml|woff|woff2)$/i;

/**
 * Route the admin subdomain to the /admin route tree while keeping one Next.js
 * deployment and one backend. Static assets, uploads, API, and Next internals
 * are shared without rewriting.
 */
export function middleware(request: NextRequest) {
  const hostHeader = request.headers.get("host") ?? "";
  const configuredAdminHost = (process.env.ADMIN_DOMAIN ?? "admin.bersihinnih.com").toLowerCase();
  const isAdminHost = isAdminHostname(hostHeader, configuredAdminHost);
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/uploads/") ||
    pathname === "/favicon.ico" ||
    STATIC_FILE_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  // On production customer domain, redirect direct /admin/* access to the admin subdomain
  if (
    !isAdminHost &&
    process.env.NODE_ENV === "production" &&
    isPublicProductionHostname(hostHeader) &&
    (pathname === "/admin" || pathname.startsWith("/admin/"))
  ) {
    const targetPath = pathname.replace(/^\/admin/, "") || "/dashboard";
    return NextResponse.redirect(`https://${configuredAdminHost}${targetPath}`);
  }

  if (!isAdminHost) return NextResponse.next();

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/admin/dashboard" : `/admin${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|uploads/).*)"],
};
