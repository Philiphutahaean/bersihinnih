"use client";

import { FormEvent, useState } from "react";
import AutoResizeTextarea from "@/components/admin/AutoResizeTextarea";

export interface ServiceRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string | null;
  features: string[];
  tone: string;
  isPopular: boolean;
  sortOrder: number;
  isActive: boolean;
}

function formatPrice(v: number) {
  return new Intl.NumberFormat("id-ID").format(v);
}

export default function ServicesManager({
  initialServices,
}: {
  initialServices: ServiceRow[];
}) {
  const [services, setServices] = useState(initialServices);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("25000");
  const [description, setDescription] = useState("");
  const [featuresText, setFeaturesText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [tone, setTone] = useState<"mint" | "yellow" | "coral">("mint");
  const [isPopular, setIsPopular] = useState(false);
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  function startEdit(s: ServiceRow) {
    setEditingId(s.id);
    setName(s.name);
    setPrice(String(s.price));
    setDescription(s.description);
    setFeaturesText(s.features.join("\n"));
    setImageUrl(s.imageUrl ?? "");
    setTone((s.tone as "mint" | "yellow" | "coral") || "mint");
    setIsPopular(s.isPopular);
    setSortOrder(String(s.sortOrder));
    setIsActive(s.isActive);
    setFeedback("");
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setPrice("25000");
    setDescription("");
    setFeaturesText("");
    setImageUrl("");
    setTone("mint");
    setIsPopular(false);
    setSortOrder("0");
    setIsActive(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback("");

    const payload = {
      name,
      price: Number(price),
      description,
      features: featuresText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      imageUrl,
      tone,
      isPopular,
      sortOrder: Number(sortOrder) || 0,
      isActive,
    };

    try {
      const url = editingId
        ? `/api/admin/services/${editingId}`
        : "/api/admin/services";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal menyimpan layanan.");
      } else {
        if (editingId) {
          setServices((prev) =>
            prev.map((item) => (item.id === editingId ? data.service : item)),
          );
          setFeedback(`Layanan "${data.service.name}" berhasil diperbarui.`);
        } else {
          setServices((prev) => [...prev, data.service]);
          setFeedback(`Layanan "${data.service.name}" berhasil ditambahkan.`);
        }
        resetForm();
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: ServiceRow) {
    setFeedback("");
    const res = await fetch(`/api/admin/services/${s.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Gagal menghapus layanan.");
      return;
    }
    if (data.softDeleted) {
      setServices((prev) =>
        prev.map((item) =>
          item.id === s.id ? { ...item, isActive: false } : item,
        ),
      );
      setFeedback(data.message);
    } else {
      setServices((prev) => prev.filter((item) => item.id !== s.id));
      setFeedback(`Layanan "${s.name}" dihapus.`);
    }
  }

  return (
    <div className="admin-two-col">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>{editingId ? "Edit Layanan" : "Tambah Layanan Baru"}</h2>
            <p>Perubahan langsung sinkron ke halaman pricing &amp; booking customer.</p>
          </div>
          {editingId && (
            <button type="button" className="admin-btn-outline small" onClick={resetForm}>
              Batal edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="admin-form-grid">
          <label>
            NAMA LAYANAN
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <div className="admin-inline-2">
            <label>
              HARGA (RP)
              <input
                type="number"
                min={1000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </label>
            <label>
              URUTAN TAMPIL
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </label>
          </div>
          <label>
            DESKRIPSI SINGKAT
            <AutoResizeTextarea
              minHeight={70}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>
          <label>
            POIN FITUR (1 BARIS PER POIN)
            <AutoResizeTextarea
              minHeight={90}
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              placeholder={"Pembersihan kotoran ringan\nFinishing bersih dan rapi"}
            />
          </label>
          <div className="admin-inline-2">
            <label>
              URL GAMBAR (OPSIONAL)
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
              />
            </label>
            <label>
              WARNA KARTU
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as "mint" | "yellow" | "coral")}
              >
                <option value="mint">Cream / Mint</option>
                <option value="yellow">Yellow</option>
                <option value="coral">Coral</option>
              </select>
            </label>
          </div>
          <div className="admin-checks">
            <label className="admin-check-label">
              <input
                type="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
              />
              Tandai sebagai Most Popular
            </label>
            <label className="admin-check-label">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Aktif di website
            </label>
          </div>

          {feedback && <div className="admin-alert info">{feedback}</div>}

          <button type="submit" className="admin-btn-primary" disabled={saving}>
            {saving
              ? "Menyimpan..."
              : editingId
                ? "Simpan Perubahan"
                : "Tambah Layanan"}
          </button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Daftar Layanan ({services.length})</h2>
            <p>Klik edit untuk mengubah harga atau detail perawatan.</p>
          </div>
        </div>
        <div className="admin-list-items">
          {services.map((s) => (
            <div key={s.id} className="admin-list-card">
              <div>
                <strong>
                  {s.name} — Rp{formatPrice(s.price)}
                </strong>
                <p>{s.description}</p>
                <div className="admin-meta-pills">
                  <span className={`admin-badge subtle ${s.isActive ? "paid" : "unpaid"}`}>
                    {s.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                  {s.isPopular && <span className="admin-badge">Popular</span>}
                </div>
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="admin-btn-outline small"
                  onClick={() => startEdit(s)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="admin-btn-danger small"
                  onClick={() => void handleDelete(s)}
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
