import Link from "next/link";
import { signOut } from "@/auth";
import { requirePagePermission } from "@/lib/authorization";
import { hasPermission, type Permission } from "@/lib/permissions";
import { LogOut } from "lucide-react";
import AdminNav, { type AdminNavItem } from "@/components/admin/AdminNav";

const navigation: Array<AdminNavItem & { permission: Permission }> = [
  { href: "/dashboard", label: "Overview", icon: "dashboard", permission: "dashboard:read" },
  { href: "/orders", label: "Orders", icon: "orders", permission: "orders:read" },
  { href: "/customers", label: "Customers", icon: "customers", permission: "customers:read" },
  { href: "/payments", label: "Payments", icon: "payments", permission: "payments:read" },
  { href: "/services", label: "Services", icon: "services", permission: "services:manage" },
  { href: "/promos", label: "Promos", icon: "promos", permission: "promos:manage" },
  { href: "/blog", label: "Blog management", icon: "blog", permission: "blog:manage" },
  { href: "/reports", label: "Reports", icon: "reports", permission: "reports:read" },
  { href: "/settings", label: "Settings & users", icon: "settings", permission: "settings:manage" },
];

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { actor, prefix } = await requirePagePermission("dashboard:read");
  const visibleNavigation = navigation
    .filter((item) => hasPermission(actor.role, item.permission))
    .map(({ href, label, icon }) => ({ href, label, icon }));

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href={`${prefix}/dashboard`} className="admin-brand">
          bersihinnih<span>.</span>
          <small>WORKSPACE</small>
        </Link>
        <div className="admin-sidebar-label">WORKSPACE</div>
        <AdminNav items={visibleNavigation} prefix={prefix} />
        <div className="admin-sidebar-bottom">
          <div className="admin-user">
            <div className="admin-avatar">{actor.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{actor.name}</strong>
              <small>{actor.role}</small>
            </div>
          </div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: `${prefix}/login` });
            }}
          >
            <button
              className="admin-signout"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} /> <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>BERSIHINNIH / OPERATIONS</span>
          <span className="admin-role-pill">{actor.role}</span>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
