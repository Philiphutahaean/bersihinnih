"use client";

import { useState } from "react";
import type { PaymentMethod, PaymentStatus } from "@prisma/client";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";

export interface PaymentRow {
  id: string;
  bookingNumber: string;
  customerName: string;
  customerPhone: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  uniqueCode?: number;
  provider: string | null;
  providerReference: string | null;
  proofUrl: string | null;
  paidAt: string | null;
  createdAt: string;
}

function formatPrice(v: number) {
  return new Intl.NumberFormat("id-ID").format(v);
}

export default function PaymentsManager({
  initialPayments,
}: {
  initialPayments: PaymentRow[];
}) {
  const [payments, setPayments] = useState(initialPayments);
  const [filter, setFilter] = useState("ALL");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const filtered = payments.filter(
    (p) => filter === "ALL" || p.status === filter,
  );

  async function updatePayment(id: string, status: PaymentStatus) {
    setSavingId(id);
    setFeedback("");
    try {
      const res = await fetch(`/api/admin/payments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal memperbarui pembayaran.");
      } else {
        setPayments((prev) =>
          prev.map((p) => (p.id === id ? { ...p, status } : p)),
        );
        setFeedback(`Status pembayaran berhasil diubah menjadi ${PAYMENT_STATUS_LABELS[status]}.`);
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">Semua status ({payments.length})</option>
          {(["UNPAID", "PENDING", "PAID", "FAILED", "EXPIRED", "REFUNDED"] as PaymentStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {PAYMENT_STATUS_LABELS[st]}
              </option>
            ),
          )}
        </select>
      </div>

      {feedback && <div className="admin-alert info">{feedback}</div>}

      <section className="admin-panel">
        {filtered.length === 0 ? (
          <div className="admin-empty-state">
            <strong>Belum ada transaksi pembayaran</strong>
            <p>Riwayat pembayaran QRIS, transfer bank, maupun tunai akan tampil di sini.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Customer</th>
                  <th>Metode</th>
                  <th>Nominal</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payment) => {
                  const isMidtransGateway =
                    payment.method === "QRIS" && payment.provider === "midtrans";
                  return (
                    <tr key={payment.id}>
                      <td>
                        <strong>{payment.bookingNumber}</strong>
                        {payment.providerReference && (
                          <div>
                            <small>{payment.providerReference}</small>
                          </div>
                        )}
                        {payment.proofUrl && (
                          <div>
                            <a
                              href={payment.proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="admin-inline-link"
                            >
                              Lihat bukti bayar
                            </a>
                          </div>
                        )}
                      </td>
                      <td>
                        <div>{payment.customerName}</div>
                        <small>{payment.customerPhone}</small>
                      </td>
                      <td>
                        <div>{PAYMENT_METHOD_LABELS[payment.method]}</div>
                        {payment.provider === "merchant_qris" && (
                          <small>GoPay Merchant QRIS</small>
                        )}
                      </td>
                      <td>
                        <strong>Rp{formatPrice(payment.amount)}</strong>
                        {(payment.uniqueCode ?? 0) > 0 && (
                          <div>
                            <small>Kode unik +Rp{payment.uniqueCode}</small>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`admin-badge subtle ${payment.status.toLowerCase()}`}>
                          {PAYMENT_STATUS_LABELS[payment.status]}
                        </span>
                      </td>
                      <td>
                        {isMidtransGateway ? (
                          <small>Otomatis via webhook</small>
                        ) : payment.status !== "PAID" ? (
                          <button
                            type="button"
                            className="admin-btn-primary small"
                            disabled={savingId === payment.id}
                            onClick={() => void updatePayment(payment.id, "PAID")}
                          >
                            {savingId === payment.id
                              ? "Memproses..."
                              : "Konfirmasi Lunas"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-btn-outline small"
                            disabled={savingId === payment.id}
                            onClick={() =>
                              void updatePayment(payment.id, "REFUNDED")
                            }
                          >
                            Tandai Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
