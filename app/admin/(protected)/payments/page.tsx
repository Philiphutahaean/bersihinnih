import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import PaymentsManager, { type PaymentRow } from "@/components/admin/PaymentsManager";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  await requirePagePermission("payments:read");
  await expireAndCleanupOrders();

  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      order: {
        select: {
          bookingNumber: true,
          total: true,
          customer: { select: { name: true, phone: true } },
        },
      },
    },
  });

  const rows: PaymentRow[] = payments.map((p) => ({
    id: p.id,
    bookingNumber: p.order.bookingNumber,
    customerName: p.order.customer.name,
    customerPhone: p.order.customer.phone,
    method: p.method,
    status: p.status,
    amount: p.amount,
    uniqueCode: Math.max(0, p.amount - p.order.total),
    provider: p.provider,
    providerReference: p.providerReference,
    proofUrl: p.proofUrl,
    paidAt: p.paidAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANAGEMENT</span>
          <h1>Payments</h1>
          <p>
            Pantau status transaksi. Pembayaran tunai/transfer bisa dikonfirmasi
            manual, sedangkan QRIS gateway diverifikasi otomatis oleh webhook.
          </p>
        </div>
        <span className="admin-date-chip">{rows.length} transaksi</span>
      </div>
      <PaymentsManager initialPayments={rows} />
    </>
  );
}
