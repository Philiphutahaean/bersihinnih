import Link from "next/link";
import { ClipboardList, CreditCard, Clock3, CheckCircle2, ArrowUpRight } from "lucide-react";
import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import { ORDER_STATUS_META, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatRupiah } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const { actor, prefix } = await requirePagePermission("dashboard:read");
  const params = await searchParams;
  const name = actor.name.split(" ")[0] ?? "Team";

  await expireAndCleanupOrders();

  const [newOrdersCount, inProgressCount, completedCount, paidRevenueAgg, recentOrders] =
    await Promise.all([
      prisma.order.count({
        where: { status: { in: ["PENDING_PAYMENT", "PAID"] } },
      }),
      prisma.order.count({
        where: {
          status: { in: ["RECEIVED", "QUEUED", "CLEANING", "QUALITY_CHECK", "READY"] },
        },
      }),
      prisma.order.count({ where: { status: "COMPLETED" } }),
      prisma.payment.aggregate({
        where: { status: "PAID" },
        _sum: { amount: true },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          customer: { select: { name: true, phone: true } },
          items: { include: { service: { select: { name: true } } } },
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      }),
    ]);

  const totalRevenue = paidRevenueAgg._sum.amount ?? 0;

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">OVERVIEW</span>
          <h1>Good day, {name}.</h1>
          <p>Berikut ringkasan operasional Bersihinnih secara real-time.</p>
        </div>
        <span className="admin-date-chip">Live database</span>
      </div>

      {params.denied === "1" && (
        <div className="admin-alert warning" role="alert">
          Akun dengan role <strong>{actor.role}</strong> tidak memiliki izin
          mengakses halaman tersebut.
        </div>
      )}

      <div className="admin-stat-grid">
        <article>
          <span>
            <ClipboardList size={18} />
          </span>
          <small>New orders</small>
          <strong>{newOrdersCount}</strong>
          <em>Menunggu bayar / terkonfirmasi</em>
        </article>
        <article>
          <span>
            <Clock3 size={18} />
          </span>
          <small>In progress</small>
          <strong>{inProgressCount}</strong>
          <em>Sedang dikerjakan / siap diambil</em>
        </article>
        <article>
          <span>
            <CheckCircle2 size={18} />
          </span>
          <small>Completed</small>
          <strong>{completedCount}</strong>
          <em>Pesanan selesai</em>
        </article>
        <article>
          <span>
            <CreditCard size={18} />
          </span>
          <small>Verified revenue</small>
          <strong>Rp{formatRupiah(totalRevenue)}</strong>
          <em>Total pembayaran berstatus lunas</em>
        </article>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Pesanan terbaru</h2>
            <p>Aktivitas order terbaru yang masuk dari website maupun operasional.</p>
          </div>
          <Link href={`${prefix}/orders`} className="admin-inline-link">
            Kelola semua pesanan <ArrowUpRight size={14} />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="admin-empty-state">
            <ClipboardList size={30} />
            <strong>Belum ada pesanan masuk</strong>
            <p>
              Pesanan baru dari halaman customer akan otomatis tampil di tabel
              ini begitu customer melakukan booking.
            </p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Customer</th>
                  <th>Layanan</th>
                  <th>Status</th>
                  <th>Pembayaran</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => {
                  const payment = order.payments[0];
                  return (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.bookingNumber}</strong>
                      </td>
                      <td>
                        <div>{order.customer.name}</div>
                        <small>{order.customer.phone}</small>
                      </td>
                      <td>
                        {order.items
                          .map((i) => `${i.service.name} ×${i.quantity}`)
                          .join(", ")}
                      </td>
                      <td>
                        <span className="admin-badge">
                          {ORDER_STATUS_META[order.status].label}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-badge subtle ${payment?.status?.toLowerCase() ?? "unpaid"}`}>
                          {payment
                            ? PAYMENT_STATUS_LABELS[payment.status]
                            : "Belum Dibayar"}
                        </span>
                      </td>
                      <td>
                        <strong>Rp{formatRupiah(order.total)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
