import { Download, CreditCard, ClipboardList, Sparkles, Truck } from "lucide-react";
import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { ORDER_STATUS_META, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatRupiah } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await requirePagePermission("reports:read");

  const [orders, paidPayments, items] = await Promise.all([
    prisma.order.findMany({ select: { status: true, handoverMethod: true } }),
    prisma.payment.findMany({
      where: { status: "PAID" },
      select: { amount: true, method: true, paidAt: true, createdAt: true },
    }),
    prisma.orderItem.findMany({
      include: {
        service: { select: { name: true } },
        order: { select: { status: true } },
      },
    }),
  ]);

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const totalRevenue = paidPayments.reduce((s, p) => s + p.amount, 0);
  const monthRevenue = paidPayments
    .filter((p) => (p.paidAt ?? p.createdAt) >= startOfMonth)
    .reduce((s, p) => s + p.amount, 0);

  const pickupCount = orders.filter((o) => o.handoverMethod === "PICKUP").length;
  const dropoffCount = orders.filter((o) => o.handoverMethod === "DROPOFF").length;

  const statusCounts = new Map<string, number>();
  for (const o of orders) {
    statusCounts.set(o.status, (statusCounts.get(o.status) ?? 0) + 1);
  }

  const servicePerf = new Map<string, { pairs: number; revenue: number }>();
  for (const item of items) {
    if (item.order.status === "CANCELLED") continue;
    const prev = servicePerf.get(item.service.name) ?? { pairs: 0, revenue: 0 };
    prev.pairs += item.quantity;
    prev.revenue += item.unitPrice * item.quantity;
    servicePerf.set(item.service.name, prev);
  }

  const methodTotals = new Map<string, { count: number; amount: number }>();
  for (const p of paidPayments) {
    const prev = methodTotals.get(p.method) ?? { count: 0, amount: 0 };
    prev.count += 1;
    prev.amount += p.amount;
    methodTotals.set(p.method, prev);
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ANALYTICS</span>
          <h1>Reports</h1>
          <p>Ringkasan pendapatan terverifikasi, performa layanan, dan distribusi pesanan.</p>
        </div>
        <a href="/api/admin/reports?format=csv" className="admin-btn-primary">
          <Download size={15} /> Export CSV
        </a>
      </div>

      <div className="admin-stat-grid">
        <article>
          <span><CreditCard size={18} /></span>
          <small>Total Revenue (Paid)</small>
          <strong>Rp{formatRupiah(totalRevenue)}</strong>
          <em>Seluruh transaksi lunas</em>
        </article>
        <article>
          <span><Sparkles size={18} /></span>
          <small>Bulan Ini</small>
          <strong>Rp{formatRupiah(monthRevenue)}</strong>
          <em>Pendapatan lunas bulan berjalan</em>
        </article>
        <article>
          <span><ClipboardList size={18} /></span>
          <small>Total Pesanan</small>
          <strong>{orders.length}</strong>
          <em>Semua status pesanan</em>
        </article>
        <article>
          <span><Truck size={18} /></span>
          <small>Drop-off vs Pick-up</small>
          <strong>{dropoffCount} / {pickupCount}</strong>
          <em>Perbandingan metode serah</em>
        </article>
      </div>

      <div className="admin-two-col">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Performa Layanan</h2>
              <p>Jumlah pasang sepatu &amp; kontribusi omzet per paket.</p>
            </div>
          </div>
          {servicePerf.size === 0 ? (
            <div className="admin-empty-state">
              <strong>Belum ada data layanan</strong>
              <p>Statistik layanan akan terisi begitu ada pesanan masuk.</p>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Layanan</th>
                    <th>Total Pasang</th>
                    <th>Estimasi Omzet</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from(servicePerf.entries()).map(([name, val]) => (
                    <tr key={name}>
                      <td><strong>{name}</strong></td>
                      <td>{val.pairs} pasang</td>
                      <td>Rp{formatRupiah(val.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Distribusi Status &amp; Pembayaran</h2>
              <p>Rincian status order dan metode pembayaran lunas.</p>
            </div>
          </div>
          <div className="admin-list-items">
            {Array.from(statusCounts.entries()).map(([status, count]) => (
              <div key={status} className="admin-kv-row">
                <span>
                  {ORDER_STATUS_META[status as keyof typeof ORDER_STATUS_META]?.label ?? status}
                </span>
                <strong>{count} order</strong>
              </div>
            ))}
            {Array.from(methodTotals.entries()).map(([method, val]) => (
              <div key={method} className="admin-kv-row">
                <span>
                  Lunas via{" "}
                  {PAYMENT_METHOD_LABELS[method as keyof typeof PAYMENT_METHOD_LABELS] ?? method}
                </span>
                <strong>
                  {val.count}× · Rp{formatRupiah(val.amount)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
