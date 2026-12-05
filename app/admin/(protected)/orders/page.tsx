import { requirePagePermission } from "@/lib/authorization";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import OrdersManager, { type AdminOrderRow } from "@/components/admin/OrdersManager";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const { actor } = await requirePagePermission("orders:read");
  const canManagePayments = hasPermission(actor.role, "payments:manage");

  await expireAndCleanupOrders();

  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      customer: true,
      items: { include: { service: { select: { name: true } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const rows: AdminOrderRow[] = orders.map((o) => ({
    id: o.id,
    bookingNumber: o.bookingNumber,
    status: o.status,
    handoverMethod: o.handoverMethod,
    pickupAddress: o.pickupAddress,
    subtotal: o.subtotal,
    pickupFee: o.pickupFee,
    total: o.total,
    customerNote: o.customerNote,
    createdAt: o.createdAt.toISOString(),
    customer: {
      name: o.customer.name,
      phone: o.customer.phone,
      email: o.customer.email,
    },
    items: o.items.map((item) => ({
      id: item.id,
      serviceName: item.service.name,
      shoeType: item.shoeType,
      shoeBrand: item.shoeBrand,
      quantity: item.quantity,
      photoUrl: item.photoUrl,
      careNotes: item.careNotes,
    })),
    latestPayment: o.payments[0]
      ? {
          id: o.payments[0].id,
          method: o.payments[0].method,
          status: o.payments[0].status,
          amount: o.payments[0].amount,
          uniqueCode: Math.max(0, o.payments[0].amount - o.total),
          provider: o.payments[0].provider,
          proofUrl: o.payments[0].proofUrl,
        }
      : null,
  }));

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANAGEMENT</span>
          <h1>Orders</h1>
          <p>Kelola pesanan masuk, perbarui progres pengerjaan, dan tulis log tracking otomatis.</p>
        </div>
        <span className="admin-date-chip">{rows.length} pesanan</span>
      </div>
      <OrdersManager
        initialOrders={rows}
        canManagePayments={canManagePayments}
      />
    </>
  );
}
