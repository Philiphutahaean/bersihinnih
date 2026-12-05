"use client";

import { FormEvent, useState } from "react";
import type { DiscountType } from "@prisma/client";
import PromoAnnouncementBar from "@/components/PromoAnnouncementBar";
import AutoResizeTextarea from "@/components/admin/AutoResizeTextarea";

export interface PromoRow {
  id: string;
  code: string;
  title: string;
  bannerText: string;
  badgeLabel: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minOrder: number;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  showInBanner: boolean;
}

function formatPrice(v: number) {
  return new Intl.NumberFormat("id-ID").format(v);
}

function toDateInput(iso: string | null) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export default function PromosManager({
  initialPromos,
}: {
  initialPromos: PromoRow[];
}) {
  const [promos, setPromos] = useState(initialPromos);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [bannerText, setBannerText] = useState("");
  const [badgeLabel, setBadgeLabel] = useState("PROMO SPESIAL");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("15");
  const [maxDiscount, setMaxDiscount] = useState("10000");
  const [minOrder, setMinOrder] = useState("20000");
  const [maxUses, setMaxUses] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [showInBanner, setShowInBanner] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  function startEdit(p: PromoRow) {
    setEditingId(p.id);
    setCode(p.code);
    setTitle(p.title);
    setBannerText(p.bannerText);
    setBadgeLabel(p.badgeLabel);
    setDiscountType(p.discountType);
    setDiscountValue(String(p.discountValue));
    setMaxDiscount(p.maxDiscount !== null ? String(p.maxDiscount) : "");
    setMinOrder(String(p.minOrder));
    setMaxUses(p.maxUses !== null ? String(p.maxUses) : "");
    setStartsAt(toDateInput(p.startsAt));
    setEndsAt(toDateInput(p.endsAt));
    setIsActive(p.isActive);
    setShowInBanner(p.showInBanner);
    setFeedback("");
  }

  function resetForm() {
    setEditingId(null);
    setCode("");
    setTitle("");
    setBannerText("");
    setBadgeLabel("PROMO SPESIAL");
    setDiscountType("PERCENT");
    setDiscountValue("15");
    setMaxDiscount("10000");
    setMinOrder("20000");
    setMaxUses("");
    setStartsAt("");
    setEndsAt("");
    setIsActive(true);
    setShowInBanner(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback("");

    const payload = {
      code,
      title,
      bannerText,
      badgeLabel,
      discountType,
      discountValue: Number(discountValue),
      maxDiscount: discountType === "PERCENT" && maxDiscount ? Number(maxDiscount) : null,
      minOrder: Number(minOrder) || 0,
      maxUses: maxUses ? Number(maxUses) : null,
      startsAt: startsAt ? `${startsAt}T00:00:00.000Z` : "",
      endsAt: endsAt ? `${endsAt}T23:59:59.000Z` : "",
      isActive,
      showInBanner,
    };

    try {
      const url = editingId ? `/api/admin/promos/${editingId}` : "/api/admin/promos";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal menyimpan promo.");
      } else {
        if (editingId) {
          setPromos((prev) =>
            prev.map((item) => (item.id === editingId ? data.promo : item)),
          );
          setFeedback(`Promo ${data.promo.code} berhasil diperbarui.`);
        } else {
          setPromos((prev) => [data.promo, ...prev]);
          setFeedback(`Promo ${data.promo.code} berhasil dibuat!`);
        }
        resetForm();
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function quickToggle(
    promo: PromoRow,
    field: "isActive" | "showInBanner",
  ) {
    setFeedback("");
    const res = await fetch(`/api/admin/promos/${promo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !promo[field] }),
    });
    const data = await res.json();
    if (res.ok) {
      setPromos((prev) =>
        prev.map((item) => (item.id === promo.id ? data.promo : item)),
      );
      setFeedback(`Status promo ${promo.code} diperbarui.`);
    }
  }

  async function handleDelete(promo: PromoRow) {
    const res = await fetch(`/api/admin/promos/${promo.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPromos((prev) => prev.filter((item) => item.id !== promo.id));
      setFeedback(`Promo ${promo.code} dihapus.`);
    }
  }

  const previewPromo = {
    id: "preview",
    code: code.trim().toUpperCase() || "FRESH20",
    title: title.trim() || "Promo Fresh Steps",
    bannerText:
      bannerText.trim() ||
      "Diskon spesial perawatan sepatu Bersihinnih! Klaim sebelum kuota habis.",
    badgeLabel: badgeLabel.trim() || "PROMO SPESIAL",
    benefitLabel:
      discountType === "PERCENT"
        ? `Diskon ${discountValue || 0}%`
        : `Potongan Rp${formatPrice(Number(discountValue) || 0)}`,
  };

  return (
    <div className="admin-stack">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Live Preview Banner Header</h2>
            <p>
              Beginilah tampilan announcement bar bergerak &amp; maskot di atas
              header website pelanggan.
            </p>
          </div>
          <span className="admin-status">LIVE PREVIEW</span>
        </div>
        <div className="admin-banner-preview-frame">
          <PromoAnnouncementBar promos={[previewPromo]} previewMode />
        </div>
      </section>

      <div className="admin-two-col">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{editingId ? "Edit Promo" : "Buat Promo Baru"}</h2>
              <p>Atur kode promo, potongan harga, masa berlaku, dan banner header.</p>
            </div>
            {editingId && (
              <button
                type="button"
                className="admin-btn-outline small"
                onClick={resetForm}
              >
                Batal edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="admin-form-grid">
            <div className="admin-inline-2">
              <label>
                KODE PROMO
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="UNAI20"
                  required
                />
              </label>
              <label>
                BADGE HEADER
                <input
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  placeholder="PROMO SPESIAL"
                  required
                />
              </label>
            </div>

            <label>
              JUDUL PROMO
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Promo Mahasiswa UNAI"
                required
              />
            </label>

            <label>
              TEKS PENGUMUMAN BANNER HEADER
              <AutoResizeTextarea
                minHeight={72}
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="Diskon 20% cuci sepatu untuk semua layanan! Pakai kode UNAI20 saat booking."
                required
              />
            </label>

            <div className="admin-inline-2">
              <label>
                TIPE DISKON
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as DiscountType)
                  }
                >
                  <option value="PERCENT">Persen (%)</option>
                  <option value="FIXED">Nominal Rupiah (Rp)</option>
                </select>
              </label>
              <label>
                {discountType === "PERCENT" ? "NILAI DISKON (%)" : "POTONGAN (RP)"}
                <input
                  type="number"
                  min={1}
                  max={discountType === "PERCENT" ? 100 : 10000000}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="admin-inline-2">
              {discountType === "PERCENT" ? (
                <label>
                  MAKS. POTONGAN (RP, OPSIONAL)
                  <input
                    type="number"
                    min={1000}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    placeholder="10000"
                  />
                </label>
              ) : (
                <label>
                  MINIMAL ORDER (RP)
                  <input
                    type="number"
                    min={0}
                    value={minOrder}
                    onChange={(e) => setMinOrder(e.target.value)}
                  />
                </label>
              )}
              <label>
                {discountType === "PERCENT" ? "MINIMAL ORDER (RP)" : "KUOTA PEMAKAIAN (OPSIONAL)"}
                <input
                  type="number"
                  min={0}
                  value={discountType === "PERCENT" ? minOrder : maxUses}
                  onChange={(e) =>
                    discountType === "PERCENT"
                      ? setMinOrder(e.target.value)
                      : setMaxUses(e.target.value)
                  }
                  placeholder={discountType === "PERCENT" ? "20000" : "Tanpa batas"}
                />
              </label>
            </div>

            {discountType === "PERCENT" && (
              <label>
                KUOTA PEMAKAIAN (OPSIONAL)
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Kosongkan jika tanpa batas"
                />
              </label>
            )}

            <div className="admin-inline-2">
              <label>
                MULAI BERLAKU (OPSIONAL)
                <input
                  type="date"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </label>
              <label>
                BERAKHIR PADA (OPSIONAL)
                <input
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </label>
            </div>

            <div className="admin-checks">
              <label className="admin-check-label">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Promo aktif
              </label>
              <label className="admin-check-label">
                <input
                  type="checkbox"
                  checked={showInBanner}
                  onChange={(e) => setShowInBanner(e.target.checked)}
                />
                Tampilkan di Banner Header
              </label>
            </div>

            {feedback && <div className="admin-alert info">{feedback}</div>}

            <button type="submit" className="admin-btn-primary" disabled={saving}>
              {saving
                ? "Menyimpan..."
                : editingId
                  ? "Simpan Perubahan"
                  : "Buat Promo"}
            </button>
          </form>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Daftar Promo ({promos.length})</h2>
              <p>Aktifkan atau tampilkan promo di banner header hanya dengan 1 klik.</p>
            </div>
          </div>

          {promos.length === 0 ? (
            <div className="admin-empty-state">
              <strong>Belum ada promo</strong>
              <p>Buat promo pertama di form sebelah kiri untuk langsung tampil di website.</p>
            </div>
          ) : (
            <div className="admin-list-items">
              {promos.map((promo) => (
                <div key={promo.id} className="admin-list-card">
                  <div>
                    <div className="admin-meta-pills" style={{ marginBottom: 6 }}>
                      <span className="admin-badge">{promo.code}</span>
                      <span className={`admin-badge subtle ${promo.isActive ? "paid" : "unpaid"}`}>
                        {promo.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                      {promo.showInBanner && (
                        <span className="admin-badge subtle pending">Di Header</span>
                      )}
                    </div>
                    <strong>
                      {promo.title} ·{" "}
                      {promo.discountType === "PERCENT"
                        ? `${promo.discountValue}%`
                        : `Rp${formatPrice(promo.discountValue)}`}
                    </strong>
                    <p>{promo.bannerText}</p>
                    <small>
                      Terpakai: {promo.usedCount}
                      {promo.maxUses ? ` / ${promo.maxUses}` : " (unlimited)"}
                      {promo.minOrder > 0
                        ? ` · Min. order Rp${formatPrice(promo.minOrder)}`
                        : ""}
                    </small>
                  </div>
                  <div className="admin-row-actions-col">
                    <button
                      type="button"
                      className="admin-btn-outline small"
                      onClick={() => void quickToggle(promo, "showInBanner")}
                    >
                      {promo.showInBanner ? "Sembunyikan Banner" : "Tampilkan Banner"}
                    </button>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="admin-btn-outline small"
                        onClick={() => void quickToggle(promo, "isActive")}
                      >
                        {promo.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        className="admin-btn-outline small"
                        onClick={() => startEdit(promo)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="admin-btn-danger small"
                        onClick={() => void handleDelete(promo)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
