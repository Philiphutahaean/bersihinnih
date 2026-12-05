"use client";

import { useState } from "react";
import type { HandoverMethod, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import {
  HANDOVER_LABELS,
  ORDER_STATUS_LIST,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";

export interface AdminOrderRow {
  id: string;
  bookingNumber: string;
  status: OrderStatus;
  handoverMethod: HandoverMethod;
  pickupAddress: string | null;
  subtotal: number;
  pickupFee: number;
  total: number;
  customerNote: string | null;
  createdAt: string;
  customer: { name: string; phone: string; email: string | null };
  items: Array<{
    id: string;
    serviceName: string;
    shoeType: string;
    shoeBrand: string | null;
    quantity: number;
    photoUrl: string | null;
    careNotes: string | null;
  }>;
  latestPayment: {
    id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    uniqueCode: number;
    provider: string | null;
    proofUrl: string | null;
  } | null;
}

function formatPrice(v: number) {
  return new Intl.NumberFormat("id-ID").format(v);
}

export default function OrdersManager({
  initialOrders,
  canManagePayments = false,
}: {
  initialOrders: AdminOrderRow[];
  canManagePayments?: boolean;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmingPaymentId, setConfirmingPaymentId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [purgingCancelled, setPurgingCancelled] = useState(false);
  const [draftStatus, setDraftStatus] = useState<Record<string, OrderStatus>>({});
  const [draftNote, setDraftNote] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");

  const cancelledCount = orders.filter((o) => o.status === "CANCELLED").length;

  const filtered = orders.filter((order) => {
    const matchesStatus = statusFilter === "ALL" || order.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      order.bookingNumber.toLowerCase().includes(q) ||
      order.customer.name.toLowerCase().includes(q) ||
      order.customer.phone.includes(q);
    return matchesStatus && matchesQuery;
  });

  async function handleUpdateStatus(order: AdminOrderRow) {
    const nextStatus = draftStatus[order.id] ?? order.status;
    const note = draftNote[order.id] ?? "";
    setSavingId(order.id);
    setFeedback("");
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, description: note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal memperbarui status pesanan.");
      } else {
        const updatedPayment = data.order?.payments?.[0];
        setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id
              ? {
                  ...item,
                  status: nextStatus,
                  latestPayment:
                    item.latestPayment && updatedPayment
                      ? {
                          ...item.latestPayment,
                          status: updatedPayment.status,
                        }
                      : item.latestPayment,
                }
              : item,
          ),
        );
        setDraftNote((prev) => ({ ...prev, [order.id]: "" }));
        setFeedback(`Status ${order.bookingNumber} diperbarui ke ${ORDER_STATUS_META[nextStatus].label}.`);
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleConfirmPayment(order: AdminOrderRow) {
    if (!order.latestPayment) return;
    setConfirmingPaymentId(order.latestPayment.id);
    setFeedback("");
    try {
      const res = await fetch(`/api/admin/payments/${order.latestPayment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal mengonfirmasi pembayaran.");
      } else {
        const nextOrderStatus =
          order.status === "PENDING_PAYMENT" ? "PAID" : order.status;
        setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id
              ? {
                  ...item,
                  status: nextOrderStatus,
                  latestPayment: item.latestPayment
                    ? { ...item.latestPayment, status: "PAID" }
                    : null,
                }
              : item,
          ),
        );
        setDraftStatus((prev) => ({ ...prev, [order.id]: nextOrderStatus }));
        setFeedback(
          `Pembayaran ${order.bookingNumber} (Rp${formatPrice(order.latestPayment.amount)}) dikonfirmasi Lunas!`,
        );
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setConfirmingPaymentId(null);
    }
  }

  async function handleDeleteCancelledOrder(order: AdminOrderRow) {
    setDeletingId(order.id);
    setFeedback("");
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal menghapus pesanan.");
      } else {
        setOrders((prev) => prev.filter((item) => item.id !== order.id));
        setFeedback(`Pesanan batal ${order.bookingNumber} dihapus permanen.`);
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handlePurgeAllCancelled() {
    setPurgingCancelled(true);
    setFeedback("");
    try {
      const res = await fetch("/api/admin/orders", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal membersihkan pesanan batal.");
      } else {
        setOrders((prev) => prev.filter((item) => item.status !== "CANCELLED"));
        setFeedback(
          `${data.deletedCount ?? 0} pesanan berstatus Dibatalkan berhasil dihapus permanen.`,
        );
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setPurgingCancelled(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <input
          type="search"
          placeholder="Cari nomor booking, nama, atau nomor HP..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">Semua status ({orders.length})</option>
          {ORDER_STATUS_LIST.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
        </select>
        {canManagePayments && cancelledCount > 0 && (
          <button
            type="button"
            className="admin-btn-danger"
            disabled={purgingCancelled}
            onClick={() => void handlePurgeAllCancelled()}
          >
            {purgingCancelled
              ? "Membersihkan..."
              : `Bersihkan Order Batal (${cancelledCount})`}
          </button>
        )}
      </div>

      {feedback && <div className="admin-alert info">{feedback}</div>}

      {filtered.length === 0 ? (
        <section className="admin-panel admin-empty-state">
          <strong>Tidak ada pesanan yang cocok</strong>
          <p>Ubah filter pencarian atau tunggu booking baru masuk.</p>
        </section>
      ) : (
        <div className="admin-cards-list">
          {filtered.map((order) => (
            <article className="admin-panel admin-order-card" key={order.id}>
              <div className="admin-order-top">
                <div>
                  <span className="admin-eyebrow">{order.bookingNumber}</span>
                  <h3>{order.customer.name}</h3>
                  <small>
                    {order.customer.phone}
                    {order.customer.email ? ` · ${order.customer.email}` : ""} ·{" "}
                    {HANDOVER_LABELS[order.handoverMethod]}
                  </small>
                </div>
                <div className="admin-order-badges">
                  <span className="admin-badge">
                    {ORDER_STATUS_META[order.status].label}
                  </span>
                  {order.latestPayment && (
                    <span className={`admin-badge subtle ${order.latestPayment.status.toLowerCase()}`}>
                      {PAYMENT_METHOD_LABELS[order.latestPayment.method]} ·{" "}
                      {PAYMENT_STATUS_LABELS[order.latestPayment.status]}
                    </span>
                  )}
                  <div style={{ textAlign: "right" }}>
                    <strong>
                      Rp
                      {formatPrice(order.latestPayment?.amount ?? order.total)}
                    </strong>
                    {(order.latestPayment?.uniqueCode ?? 0) > 0 && (
                      <div>
                        <small>
                          Kode unik +Rp{order.latestPayment?.uniqueCode}
                        </small>
                      </div>
                    )}
                  </div>
                  {canManagePayments &&
                    order.status !== "CANCELLED" &&
                    order.latestPayment &&
                    order.latestPayment.status !== "PAID" &&
                    order.latestPayment.provider !== "midtrans" && (
                      <button
                        type="button"
                        className="admin-btn-primary small"
                        disabled={confirmingPaymentId === order.latestPayment.id}
                        onClick={() => void handleConfirmPayment(order)}
                      >
                        {confirmingPaymentId === order.latestPayment.id
                          ? "Memproses..."
                          : "Konfirmasi Lunas"}
                      </button>
                    )}
                  {canManagePayments && order.status === "CANCELLED" && (
                    <button
                      type="button"
                      className="admin-btn-danger small"
                      disabled={deletingId === order.id}
                      onClick={() => void handleDeleteCancelledOrder(order)}
                    >
                      {deletingId === order.id ? "Menghapus..." : "Hapus"}
                    </button>
                  )}
                </div>
              </div>

              <div className="admin-order-details">
                {order.latestPayment?.proofUrl && (
                  <p className="admin-note-line">
                    <a
                      href={order.latestPayment.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-inline-link"
                    >
                      Lihat bukti pembayaran customer
                    </a>
                  </p>
                )}
                {order.items.map((item) => (
                  <div key={item.id} className="admin-order-item">
                    <strong>
                      {item.serviceName} × {item.quantity}
                    </strong>
                    <span>
                      {item.shoeType}
                      {item.shoeBrand ? ` (${item.shoeBrand})` : ""}
                    </span>
                    {item.careNotes && <small>Catatan: {item.careNotes}</small>}
                    {item.photoUrl && (
                      <a
                        href={item.photoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-inline-link"
                      >
                        Lihat foto sepatu
                      </a>
                    )}
                  </div>
                ))}
                {order.pickupAddress && (
                  <p className="admin-note-line">
                    <strong>Alamat penjemputan:</strong> {order.pickupAddress}
                  </p>
                )}
              </div>

              <div className="admin-order-actions">
                <select
                  aria-label={`Status untuk ${order.bookingNumber}`}
                  value={draftStatus[order.id] ?? order.status}
                  onChange={(e) =>
                    setDraftStatus((prev) => ({
                      ...prev,
                      [order.id]: e.target.value as OrderStatus,
                    }))
                  }
                >
                  {ORDER_STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Catatan tracking opsional (mis. sedang dikeringkan)"
                  value={draftNote[order.id] ?? ""}
                  onChange={(e) =>
                    setDraftNote((prev) => ({ ...prev, [order.id]: e.target.value }))
                  }
                />
                <button
                  type="button"
                  className="admin-btn-primary"
                  disabled={savingId === order.id}
                  onClick={() => void handleUpdateStatus(order)}
                >
                  {savingId === order.id ? "Menyimpan..." : "Simpan status"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
