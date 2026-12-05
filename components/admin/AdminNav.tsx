"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  CreditCard,
  Sparkles,
  TicketPercent,
  Newspaper,
  Settings,
  BarChart3,
} from "lucide-react";

export type NavIconKey =
  | "dashboard"
  | "orders"
  | "customers"
  | "payments"
  | "services"
  | "promos"
  | "blog"
  | "reports"
  | "settings";

const iconMap = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  customers: Users,
  payments: CreditCard,
  services: Sparkles,
  promos: TicketPercent,
  blog: Newspaper,
  reports: BarChart3,
  settings: Settings,
};

export interface AdminNavItem {
  href: string;
  label: string;
  icon: NavIconKey;
}

export default function AdminNav({
  items,
  prefix,
}: {
  items: AdminNavItem[];
  prefix: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin navigation">
      {items.map(({ href, label, icon }) => {
        const Icon = iconMap[icon];
        const fullHref = `${prefix}${href}`;
        const active =
          pathname === fullHref ||
          pathname === `/admin${href}` ||
          pathname === href;
        return (
          <Link
            href={fullHref}
            key={href}
            title={label}
            aria-label={label}
            className={active ? "active" : undefined}
          >
            <Icon size={17} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
