"use client";

import { FormEvent, useState } from "react";
import jsQR from "jsqr";
import type { UserRole } from "@/lib/permissions";
import AutoResizeTextarea from "@/components/admin/AutoResizeTextarea";

export interface StoreSettingData {
  storeName: string;
  storeAddress: string;
  storeLat: string;
  storeLng: string;
  pickupFee: number;
  whatsappNumber: string;
  instagramUrl: string;
  operatingHours: string;
  qrisStaticPayload: string;
  qrisMerchantName: string;
}

export interface TeamUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface ActivityLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export default function SettingsManager({
  initialSetting,
  initialUsers,
  initialLogs,
}: {
  initialSetting: StoreSettingData;
  initialUsers: TeamUserRow[];
  initialLogs: ActivityLogRow[];
}) {
  const [setting, setSetting] = useState(initialSetting);
  const [users, setUsers] = useState(initialUsers);
  const [savingSetting, setSavingSetting] = useState(false);
  const [settingMsg, setSettingMsg] = useState("");
  const [decodingQr, setDecodingQr] = useState(false);

  async function handleDecodeQrisImage(file: File | undefined) {
    if (!file) return;
    setDecodingQr(true);
    setSettingMsg("");

    try {
      const bitmapUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Gagal memuat gambar QRIS."));
        el.src = bitmapUrl;
      });
      URL.revokeObjectURL(bitmapUrl);

      // Try multiple scales for reliable decoding on high-res GoPay posters
      const maxSides = [1200, 800, 1800, img.naturalWidth];
      let decoded: string | null = null;

      for (const maxSide of maxSides) {
        const scale = Math.min(
          1,
          maxSide / Math.max(img.naturalWidth, img.naturalHeight),
        );
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const result = jsQR(imageData.data, w, h);
        if (result?.data) {
          decoded = result.data.trim();
          break;
        }
      }

      if (!decoded) {
        setSettingMsg(
          "QR code tidak terbaca dari gambar tersebut. Pastikan gambar QRIS jelas/tajam (crop bagian kotaknya saja).",
        );
      } else {
        setSetting((prev) => ({ ...prev, qrisStaticPayload: decoded }));
        setSettingMsg(
          "Kode QRIS berhasil dibaca! Klik 'Simpan Pengaturan Toko' untuk mengaktifkan QRIS nominal otomatis.",
        );
      }
    } catch {
      setSettingMsg("Gagal membaca file gambar QRIS.");
    } finally {
      setDecodingQr(false);
    }
  }

  // New user form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("STAFF");
  const [savingUser, setSavingUser] = useState(false);
  const [userMsg, setUserMsg] = useState("");

  async function handleSaveSetting(e: FormEvent) {
    e.preventDefault();
    setSavingSetting(true);
    setSettingMsg("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setting),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingMsg(data.error ?? "Gagal menyimpan pengaturan.");
      } else {
        setSetting((prev) => ({
          ...prev,
          qrisMerchantName: data.setting?.qrisMerchantName ?? "",
        }));
        setSettingMsg("Pengaturan toko & QRIS berhasil disimpan.");
      }
    } catch {
      setSettingMsg("Gagal terhubung ke server.");
    } finally {
      setSavingSetting(false);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserMsg(data.error ?? "Gagal membuat akun tim.");
      } else {
        setUsers((prev) => [...prev, data.user]);
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        setNewRole("STAFF");
        setUserMsg(`Akun ${data.user.email} (${data.user.role}) berhasil ditambahkan.`);
      }
    } catch {
      setUserMsg("Gagal terhubung ke server.");
    } finally {
      setSavingUser(false);
    }
  }

  async function toggleUserActive(user: TeamUserRow) {
    setUserMsg("");
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserMsg(data.error ?? "Gagal mengubah status akun.");
    } else {
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? data.user : u)),
      );
      setUserMsg(`Akun ${user.email} kini ${data.user.isActive ? "aktif" : "nonaktif"}.`);
    }
  }

  async function changeUserRole(user: TeamUserRow, role: UserRole) {
    setUserMsg("");
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserMsg(data.error ?? "Gagal mengubah role.");
    } else {
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? data.user : u)),
      );
      setUserMsg(`Role ${user.email} diperbarui ke ${role}.`);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-two-col">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Pengaturan Toko &amp; Peta Drop-off</h2>
              <p>Atur alamat, koordinat Google Maps, biaya pick-up, dan kontak toko.</p>
            </div>
          </div>

          <form onSubmit={handleSaveSetting} className="admin-form-grid">
            <label>
              NAMA TOKO
              <input
                value={setting.storeName}
                onChange={(e) =>
                  setSetting({ ...setting, storeName: e.target.value })
                }
                required
              />
            </label>
            <label>
              ALAMAT LENGKAP TOKO
              <AutoResizeTextarea
                minHeight={72}
                value={setting.storeAddress}
                onChange={(e) =>
                  setSetting({ ...setting, storeAddress: e.target.value })
                }
              />
            </label>
            <div className="admin-inline-2">
              <label>
                LATITUDE (GOOGLE MAPS)
                <input
                  value={setting.storeLat}
                  onChange={(e) =>
                    setSetting({ ...setting, storeLat: e.target.value })
                  }
                  placeholder="-6.8065"
                />
              </label>
              <label>
                LONGITUDE (GOOGLE MAPS)
                <input
                  value={setting.storeLng}
                  onChange={(e) =>
                    setSetting({ ...setting, storeLng: e.target.value })
                  }
                  placeholder="107.5812"
                />
              </label>
            </div>
            <div className="admin-inline-2">
              <label>
                BIAYA PICK-UP (RP)
                <input
                  type="number"
                  min={0}
                  value={setting.pickupFee}
                  onChange={(e) =>
                    setSetting({
                      ...setting,
                      pickupFee: Number(e.target.value) || 0,
                    })
                  }
                />
              </label>
              <label>
                JAM OPERASIONAL
                <input
                  value={setting.operatingHours}
                  onChange={(e) =>
                    setSetting({ ...setting, operatingHours: e.target.value })
                  }
                  placeholder="Senin – Sabtu, 09.00 – 20.00 WIB"
                />
              </label>
            </div>
            <div className="admin-inline-2">
              <label>
                NOMOR WHATSAPP TOKO
                <input
                  value={setting.whatsappNumber}
                  onChange={(e) =>
                    setSetting({ ...setting, whatsappNumber: e.target.value })
                  }
                  placeholder="0812xxxxxxxx"
                />
              </label>
              <label>
                URL INSTAGRAM
                <input
                  value={setting.instagramUrl}
                  onChange={(e) =>
                    setSetting({ ...setting, instagramUrl: e.target.value })
                  }
                  placeholder="https://instagram.com/bersihinnih"
                />
              </label>
            </div>

            <div className="admin-qris-box">
              <div className="admin-label-row">
                <strong>QRIS GoPay Merchant (Nominal Otomatis)</strong>
                {setting.qrisMerchantName && (
                  <span className="admin-badge subtle paid">
                    Merchant: {setting.qrisMerchantName}
                  </span>
                )}
              </div>
              <p className="admin-qris-help">
                Upload gambar QRIS GoPay Merchant kamu — sistem akan otomatis
                membaca kode EMVCo dan menyisipkan nominal pas di setiap pesanan
                pelanggan.
              </p>
              <div className="admin-row-actions">
                <label className="admin-btn-primary small admin-upload-btn">
                  {decodingQr
                    ? "Membaca QRIS..."
                    : "Upload Gambar QRIS GoPay Merchant"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(e) =>
                      void handleDecodeQrisImage(e.target.files?.[0])
                    }
                  />
                </label>
                {setting.qrisStaticPayload && (
                  <button
                    type="button"
                    className="admin-btn-outline small"
                    onClick={() =>
                      setSetting({
                        ...setting,
                        qrisStaticPayload: "",
                        qrisMerchantName: "",
                      })
                    }
                  >
                    Hapus QRIS
                  </button>
                )}
              </div>
              <label>
                STRING QRIS STATIS (OTOMATIS TERISI DARI GAMBAR / BISA TEMPEL MANUAL)
                <AutoResizeTextarea
                  minHeight={64}
                  value={setting.qrisStaticPayload}
                  onChange={(e) =>
                    setSetting({ ...setting, qrisStaticPayload: e.target.value })
                  }
                  placeholder="000201010211..."
                />
              </label>
            </div>

            {settingMsg && <div className="admin-alert info">{settingMsg}</div>}

            <button
              type="submit"
              className="admin-btn-primary"
              disabled={savingSetting}
            >
              {savingSetting ? "Menyimpan..." : "Simpan Pengaturan Toko"}
            </button>
          </form>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Akun Internal Tim ({users.length})</h2>
              <p>Hanya OWNER yang dapat menambah atau menonaktifkan akun tim.</p>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="admin-form-grid">
            <div className="admin-inline-2">
              <label>
                NAMA
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </label>
              <label>
                ROLE
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                >
                  <option value="STAFF">STAFF</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="OWNER">OWNER</option>
                </select>
              </label>
            </div>
            <div className="admin-inline-2">
              <label>
                EMAIL
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                PASSWORD (MIN 12 KARAKTER)
                <input
                  type="password"
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </label>
            </div>
            <button
              type="submit"
              className="admin-btn-primary"
              disabled={savingUser}
            >
              {savingUser ? "Membuat akun..." : "Tambah Akun Tim"}
            </button>
          </form>

          {userMsg && <div className="admin-alert info">{userMsg}</div>}

          <div className="admin-list-items" style={{ marginTop: 18 }}>
            {users.map((u) => (
              <div key={u.id} className="admin-list-card">
                <div>
                  <strong>{u.name}</strong>
                  <p>{u.email}</p>
                </div>
                <div className="admin-row-actions">
                  <select
                    aria-label={`Role untuk ${u.email}`}
                    value={u.role}
                    onChange={(e) =>
                      void changeUserRole(u, e.target.value as UserRole)
                    }
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="STAFF">STAFF</option>
                  </select>
                  <button
                    type="button"
                    className={
                      u.isActive
                        ? "admin-btn-outline small"
                        : "admin-btn-primary small"
                    }
                    onClick={() => void toggleUserActive(u)}
                  >
                    {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Audit Log Aktivitas Terbaru</h2>
            <p>Setiap perubahan status pesanan, pembayaran, layanan, blog, akun, dan pengaturan tercatat otomatis.</p>
          </div>
        </div>
        {initialLogs.length === 0 ? (
          <div className="admin-empty-state">
            <strong>Belum ada catatan aktivitas</strong>
            <p>Aksi admin akan muncul secara kronologis di sini.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Aktor</th>
                  <th>Aksi</th>
                  <th>Entitas</th>
                </tr>
              </thead>
              <tbody>
                {initialLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <small>
                        {new Date(log.createdAt).toLocaleString("id-ID")}
                      </small>
                    </td>
                    <td>
                      <strong>{log.actorName}</strong>{" "}
                      <small>({log.actorRole})</small>
                    </td>
                    <td>
                      <span className="admin-badge subtle">{log.action}</span>
                    </td>
                    <td>
                      {log.entityType} · <small>{log.entityId}</small>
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
