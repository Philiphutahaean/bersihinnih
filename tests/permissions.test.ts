import { describe, expect, it } from "vitest";
import { canManageRole, hasPermission } from "@/lib/permissions";

describe("RBAC permissions", () => {
  it("grants OWNER full permissions including settings and user management", () => {
    expect(hasPermission("OWNER", "settings:manage")).toBe(true);
    expect(hasPermission("OWNER", "users:manage")).toBe(true);
    expect(hasPermission("OWNER", "reports:read")).toBe(true);
    expect(canManageRole("OWNER", "ADMIN")).toBe(true);
    expect(canManageRole("OWNER", "STAFF")).toBe(true);
  });

  it("grants ADMIN operational permissions but blocks settings and users", () => {
    expect(hasPermission("ADMIN", "orders:update")).toBe(true);
    expect(hasPermission("ADMIN", "payments:manage")).toBe(true);
    expect(hasPermission("ADMIN", "blog:manage")).toBe(true);
    expect(hasPermission("ADMIN", "reports:read")).toBe(true);
    expect(hasPermission("ADMIN", "settings:manage")).toBe(false);
    expect(hasPermission("ADMIN", "users:manage")).toBe(false);
    expect(canManageRole("ADMIN", "STAFF")).toBe(false);
  });

  it("restricts STAFF to dashboard and order operations only", () => {
    expect(hasPermission("STAFF", "dashboard:read")).toBe(true);
    expect(hasPermission("STAFF", "orders:read")).toBe(true);
    expect(hasPermission("STAFF", "orders:update")).toBe(true);
    expect(hasPermission("STAFF", "customers:read")).toBe(false);
    expect(hasPermission("STAFF", "payments:read")).toBe(false);
    expect(hasPermission("STAFF", "payments:manage")).toBe(false);
    expect(hasPermission("STAFF", "services:manage")).toBe(false);
    expect(hasPermission("STAFF", "blog:manage")).toBe(false);
    expect(hasPermission("STAFF", "reports:read")).toBe(false);
    expect(hasPermission("STAFF", "settings:manage")).toBe(false);
  });
});
