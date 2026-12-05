import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  getAdminRoutePrefix,
  isAdminHostname,
  isPublicProductionHostname,
} from "@/lib/host";
import { middleware } from "@/middleware";

describe("host helpers & subdomain middleware", () => {
  it("detects admin hosts and prefixes accurately across environments", () => {
    expect(isAdminHostname("admin.bersihinnih.com")).toBe(true);
    expect(isAdminHostname("admin.bersihinnih.com:443")).toBe(true);
    expect(isAdminHostname("bersihinnih.com")).toBe(false);
    expect(isAdminHostname("localhost:3000")).toBe(false);
    expect(isAdminHostname("bersihinnih-preview.vercel.app")).toBe(false);

    expect(getAdminRoutePrefix("admin.bersihinnih.com")).toBe("");
    expect(getAdminRoutePrefix("localhost:3000")).toBe("/admin");
    expect(getAdminRoutePrefix("192.168.1.10:3000")).toBe("/admin");
    expect(getAdminRoutePrefix("bersihinnih-preview.vercel.app")).toBe("/admin");

    expect(
      isPublicProductionHostname("bersihinnih.com", "https://bersihinnih.com"),
    ).toBe(true);
    expect(
      isPublicProductionHostname("www.bersihinnih.com", "https://bersihinnih.com"),
    ).toBe(true);
    expect(
      isPublicProductionHostname("localhost:3000", "https://bersihinnih.com"),
    ).toBe(false);
  });

  it("rewrites admin subdomain pages to /admin/* without breaking /brand/* assets", () => {
    const rootReq = new NextRequest("https://admin.bersihinnih.com/", {
      headers: { host: "admin.bersihinnih.com" },
    });
    const rootRes = middleware(rootReq);
    expect(rootRes.headers.get("x-middleware-rewrite")).toContain("/admin/dashboard");

    const loginReq = new NextRequest("https://admin.bersihinnih.com/login", {
      headers: { host: "admin.bersihinnih.com" },
    });
    const loginRes = middleware(loginReq);
    expect(loginRes.headers.get("x-middleware-rewrite")).toContain("/admin/login");

    // Regression check: brand logo and uploads must NOT be rewritten to /admin/brand/...
    const logoReq = new NextRequest(
      "https://admin.bersihinnih.com/brand/bersihinnih-logo.webp",
      { headers: { host: "admin.bersihinnih.com" } },
    );
    const logoRes = middleware(logoReq);
    expect(logoRes.headers.get("x-middleware-rewrite")).toBeNull();

    const uploadReq = new NextRequest(
      "https://admin.bersihinnih.com/uploads/sample.jpg",
      { headers: { host: "admin.bersihinnih.com" } },
    );
    const uploadRes = middleware(uploadReq);
    expect(uploadRes.headers.get("x-middleware-rewrite")).toBeNull();
  });
});
