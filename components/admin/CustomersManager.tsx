"use client";

import { useState } from "react";

export interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

function formatPrice(v: number) {
  return new Intl.NumberFormat("id-ID").format(v);
}

export default function CustomersManager({
  initialCustomers,
}: {
  initialCustomers: CustomerRow[];
}) {
  const [query, setQuery] = useState("");

  const filtered = initialCustomers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.email ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <input
          type="search"
          placeholder="Cari nama customer, nomor HP, atau email..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <section className="admin-panel">
        {filtered.length === 0 ? (
          <div className="admin-empty-state">
            <strong>Belum ada data customer</strong>
            <p>Data customer otomatis tersimpan setiap kali ada booking baru.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>WhatsApp / HP</th>
                  <th>Email</th>
                  <th>Jumlah Order</th>
                  <th>Total Transaksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <strong>{customer.name}</strong>
                    </td>
                    <td>{customer.phone}</td>
                    <td>{customer.email || "—"}</td>
                    <td>{customer.orderCount}</td>
                    <td>
                      <strong>Rp{formatPrice(customer.totalSpent)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
