export type UserRole = "OWNER" | "ADMIN" | "STAFF";

export type Permission =
  | "dashboard:read"
  | "orders:read"
  | "orders:update"
  | "customers:read"
  | "payments:read"
  | "payments:manage"
  | "services:manage"
  | "promos:manage"
  | "blog:manage"
  | "reports:read"
  | "users:manage"
  | "settings:manage";

const rolePermissions: Record<UserRole, Permission[]> = {
  OWNER: [
    "dashboard:read",
    "orders:read",
    "orders:update",
    "customers:read",
    "payments:read",
    "payments:manage",
    "services:manage",
    "promos:manage",
    "blog:manage",
    "reports:read",
    "users:manage",
    "settings:manage",
  ],
  ADMIN: [
    "dashboard:read",
    "orders:read",
    "orders:update",
    "customers:read",
    "payments:read",
    "payments:manage",
    "services:manage",
    "promos:manage",
    "blog:manage",
    "reports:read",
  ],
  STAFF: ["dashboard:read", "orders:read", "orders:update"],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function canManageRole(actor: UserRole, target: UserRole): boolean {
  if (actor !== "OWNER") return false;
  return target === "OWNER" || target === "ADMIN" || target === "STAFF";
}
