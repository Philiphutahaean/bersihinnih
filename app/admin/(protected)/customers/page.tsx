import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import CustomersManager, { type CustomerRow } from "@/components/admin/CustomersManager";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  await requirePagePermission("customers:read");

  const customers = await prisma.customer.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      orders: { select: { total: true, status: true } },
    },
  });

  const rows: CustomerRow[] = customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    orderCount: c.orders.length,
    totalSpent: c.orders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((sum, o) => sum + o.total, 0),
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANAGEMENT</span>
          <h1>Customers</h1>
          <p>Daftar pelanggan yang pernah melakukan booking di Bersihinnih.</p>
        </div>
        <span className="admin-date-chip">{rows.length} pelanggan</span>
      </div>
      <CustomersManager initialCustomers={rows} />
    </>
  );
}
