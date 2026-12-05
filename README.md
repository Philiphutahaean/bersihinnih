# Bersihinnih — Aplikasi Web & Operasional Cuci Sepatu

**Bersihinnih** adalah aplikasi full-stack Next.js untuk mengelola layanan perawatan sepatu dari awal sampai selesai — mulai dari pelanggan memesan layanan, melacak progres sepatunya secara langsung, membaca tips perawatan di blog, sampai tim internal mengatur pesanan, pembayaran, laporan, dan pengaturan toko.

Semuanya berjalan dari **satu codebase, satu backend API, dan satu database PostgreSQL**, lalu dibagi otomatis menjadi dua area berdasarkan alamat domain:

- **`bersihinnih.com`** — Website utama untuk pelanggan (landing page, booking, tracking pesanan, dan blog).
- **`admin.bersihinnih.com`** — Ruang kerja internal untuk Owner, Admin, dan Staff.

Saat dijalankan di komputer lokal (development), kamu belum perlu mengatur subdomain dulu:
- Website pelanggan: `http://localhost:3000`
- Login admin: `http://localhost:3000/admin/login`
- Cek kesehatan server & database: `http://localhost:3000/api/health`

---

## Apa Saja yang Sudah Bisa Dilakukan?

### 1. Untuk Pelanggan (Website Publik)
- **Landing Page & Katalog Layanan Dinamis** — Harga, deskripsi, dan daftar paket perawatan otomatis diambil dari database PostgreSQL (bisa diubah kapan saja dari menu Admin).
- **Banner Pengumuman Promo Berkarakter di Header** — Strip pengumuman animasi dengan maskot sepatu Bersihinnih yang memantul & berkedip, teks berjalan halus (*marquee*), badge kode promo berkilau, dan tombol **Klaim Promo** 1-klik yang langsung mengisi kode promo di modal booking.
- **Booking Wizard 3 Langkah + GPS Pick-up** — Pengalaman booking yang ringkas tanpa scroll panjang:
  1. **Layanan & Sepatu:** Pilih kartu paket, stepper jumlah pasang, chip jenis sepatu, upload foto kondisi sepatu, dan catatan khusus.
  2. **Penyerahan & Lokasi:** Pilih **Drop-off ke toko** (peta pin lokasi + petunjuk arah Google Maps) atau **Pick-up dijemput** (deteksi **Lokasi Saya / GPS** otomatis + preview peta + chip area sekitar UNAI + alamat & patokan terstruktur).
  3. **Data Diri, Promo, & Pembayaran:** Validasi kode promo real-time, pilihan metode **QRIS**, **Transfer Bank**, atau **Tunai**, dan ringkasan biaya transparan.
- **QRIS GoPay Merchant Nominal Otomatis + Kode Unik & Upload Bukti** — Jika QRIS GoPay Merchant diaktifkan dari Settings, sistem otomatis menyisipkan nominal pas + **kode unik anti-bentrok (`+Rp1–Rp299`)** ke dalam QRIS (standar EMVCo + CRC16-CCITT), lengkap dengan tombol **Simpan Gambar QRIS** dan **Upload Bukti Pembayaran**.
- **Live Order Tracking** — Pelanggan cukup memasukkan nomor booking (`BNH-YYYYMM-XXXXXX`) untuk melihat status terkini dan riwayat pengerjaan secara kronologis (nomor HP otomatis disamarkan demi privasi).
- **The Clean Journal (Blog Publik)** — Halaman daftar artikel (`/blog`) dan halaman baca lengkap (`/blog/[slug]`) untuk edukasi perawatan sepatu.

### 2. Untuk Tim Internal (Admin Workspace — Responsif Desktop & HP)
- **Overview Dashboard** — Ringkasan pesanan baru, sedang dikerjakan, selesai, pendapatan lunas, dan daftar pesanan terbaru secara real-time.
- **Orders Management** — Cari pesanan berdasarkan kode booking/nama/nomor HP, filter status, lihat nominal + kode unik + bukti bayar customer, tombol pintas **Konfirmasi Lunas** 1-klik (`OWNER`/`ADMIN`), serta perbarui status pengerjaan (`PENDING_PAYMENT` sampai `COMPLETED`) yang langsung muncul di tracking pelanggan.
- **Customers** — Daftar seluruh pelanggan beserta jumlah pesanan dan total transaksi mereka.
- **Payments** — Pantau transaksi beserta rincian **kode unik** & link **Lihat bukti bayar**. Pembayaran QRIS GoPay Merchant, Transfer Bank, dan Tunai bisa dikonfirmasi manual 1-klik setelah cek mutasi; sedangkan jika nanti memakai **Midtrans**, QRIS gateway hanya berubah lunas via webhook terverifikasi.
- **Services Management** — Tambah, ubah harga/fitur, tandai paket favorit, atau nonaktifkan layanan.
- **Promos & Header Banner** — Buat promo diskon (persen `%` atau nominal `Rp`), atur masa berlaku, minimal transaksi, kuota pemakaian, nyalakan/matikan tampilan pengumuman di header, lengkap dengan **live preview banner** langsung di halaman admin.
- **Blog Management** — Tulis, edit, upload cover image, simpan sebagai draft, atau publikasikan artikel langsung ke website dengan editor teks *auto-grow* yang bersih.
- **Reports & Export CSV** — Ringkasan pendapatan harian/bulanan/total, performa tiap layanan, perbandingan Drop-off vs Pick-up, serta tombol **Export CSV** untuk pembukuan.
- **Settings, QRIS GoPay Merchant, Akun Tim, & Audit Log (Khusus OWNER)** — Atur alamat toko, koordinat Google Maps, biaya pick-up, jam operasional, link Instagram, **upload gambar QRIS GoPay Merchant** (otomatis terbaca tanpa edit kode), kelola akun tim, dan pantau Audit Log.

---

## Teknologi yang Digunakan

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Animasi & UI:** GSAP (ScrollTrigger) + Framer Motion + Lucide Icons
- **Database:** PostgreSQL + Prisma ORM
- **Autentikasi:** Auth.js v5 (Credentials + `bcryptjs` + JWT dengan validasi live ke database)
- **Validasi:** Zod
- **QRIS Dinamis:** EMVCo QRIS + CRC16-CCITT (`qrcode` + `jsqr`) & opsional Midtrans Core API
- **Testing:** Vitest (20 automated unit tests)

---

## Cara Menjalankan di Komputer Lokal

Pastikan di komputermu sudah terpasang **Node.js 20.9+** dan **PostgreSQL** yang aktif.

### 1. Masuk ke folder proyek & install dependensi

```bash
cd bersihinnih
npm install
```

> **Tips untuk pengguna Windows:** Sebaiknya simpan folder proyek ini di luar folder sinkronisasi OneDrive (misalnya di `C:\dev\bersihinnih`) agar proses `npm install` dan `next build` lebih cepat dan bebas dari error file terkunci (*EPERM*).

### 2. Siapkan file `.env`

Salin file `.env.example` menjadi `.env`, lalu sesuaikan isinya:

```bash
cp .env.example .env
```

Isi variabel penting di dalam `.env`:

| Variabel | Wajib? | Keterangan |
| --- | :---: | --- |
| `DATABASE_URL` | Ya | Alamat koneksi PostgreSQL kamu, misal `postgresql://postgres:password@localhost:5432/bersihinnih_db?schema=public` |
| `AUTH_SECRET` | Ya | Kunci acak panjang untuk enkripsi sesi login (buat pakai `openssl rand -base64 32`) |
| `AUTH_TRUST_HOST` | Ya | Isi `true` agar Auth.js bekerja normal di proxy/hosting modern |
| `NEXT_PUBLIC_SITE_URL` | Ya | Domain utama pelanggan, misal `https://bersihinnih.com` |
| `ADMIN_DOMAIN` | Ya | Subdomain admin, misal `admin.bersihinnih.com` |
| `OWNER_NAME`, `OWNER_EMAIL`, `OWNER_PASSWORD` | Saat seed | Dipakai **hanya saat membuat akun owner pertama** (password minimal 12 karakter). Setelah akun terbuat, kamu boleh menghapus `OWNER_PASSWORD` dari `.env`. |
| `MIDTRANS_SERVER_KEY` & `MIDTRANS_IS_PRODUCTION` | Opsional | Isi untuk mengaktifkan pembuatan QRIS dinamis otomatis & verifikasi webhook Midtrans |
| `WHATSAPP_WEBHOOK_URL` & `WHATSAPP_API_TOKEN` | Opsional | Isi bila ingin mengirim notifikasi WhatsApp otomatis saat order dibuat, dibayar, atau siap diambil |

### 3. Jalankan migrasi database & isi data awal

```bash
# Terapkan skema database
npm run db:migrate

# Isi data awal: 3 paket layanan, 3 artikel blog, promo contoh (FRESH20), dan pengaturan toko default
npm run db:seed

# Buat akun OWNER pertama (menggunakan OWNER_* dari .env)
npm run db:seed-owner
```

### 4. Jalankan server development

```bash
npm run dev
```

Sekarang buka browser kamu:
- Website pelanggan: [http://localhost:3000](http://localhost:3000)
- Login workspace admin: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- Cek status server & database: [http://localhost:3000/api/health](http://localhost:3000/api/health)

---

## Pembagian Hak Akses (Role) & Keamanan

Sistem menggunakan 3 tingkat role internal yang dicek **baik di tampilan menu maupun di setiap halaman server dan API**:

- **OWNER** — Akses penuh, termasuk pengaturan toko, pengelolaan akun tim (`OWNER`/`ADMIN`/`STAFF`), dan audit log. Sistem juga mencegah akun Owner terakhir menonaktifkan dirinya sendiri agar tidak terkunci keluar.
- **ADMIN** — Mengelola operasional harian: pesanan, pelanggan, pembayaran, katalog layanan, blog, dan melihat laporan.
- **STAFF** — Melihat ringkasan dashboard serta memantau dan memperbarui progres pengerjaan pesanan.

Perlindungan tambahan yang sudah diterapkan:
- **Cek status akun secara live:** Bila seorang Owner menonaktifkan akun Staff/Admin, akses akun tersebut langsung dicabut tanpa menunggu sesi lama habis.
- **Verifikasi Webhook Pembayaran:** Endpoint `/api/payments/webhook` memverifikasi `signature_key` SHA-512 secara *timing-safe*, mencocokkan nominal transaksi, dan bersifat idempoten agar status pesanan tidak tercatat ganda.
- **Rate Limiting:** Pembatasan permintaan aktif pada login, pembuatan booking, pencarian tracking, dan unggah foto.
- **Validasi Upload Foto:** Endpoint `/api/uploads` memeriksa *magic bytes* file asli (hanya menerima JPG, PNG, atau WebP maksimal 5 MB).
- **Audit Log Otomatis:** Setiap perubahan penting di admin otomatis tersimpan di tabel `ActivityLog`.

---

## Perintah Penting & Pengujian

Sebelum melakukan deploy atau setelah mengubah kode, jalankan rangkaian pengecekan berikut:

```bash
npm run typecheck   # Cek tipe TypeScript tanpa error
npm run lint        # Cek kualitas kode dengan ESLint
npm test            # Jalankan automated unit test (Vitest)
npm run build       # Uji build produksi Next.js
```

---

## Struktur Folder Utama

```text
app/
  page.tsx                    # Landing page pelanggan (ambil data live dari DB)
  blog/                       # Halaman daftar & detail artikel publik
  admin/login/                # Halaman masuk tim internal
  admin/(protected)/          # 8 modul admin workspace yang terproteksi RBAC
  api/
    bookings/                 # Pembuatan booking pelanggan
    tracking/                 # Lacak progres pesanan berdasarkan nomor booking
    services/ & blog/         # API publik layanan & artikel
    uploads/                  # Upload foto aman dengan pengecekan magic bytes
    promos/validate/          # Validasi kode promo real-time
    payments/proof/           # Upload bukti pembayaran customer
    payments/webhook/         # Webhook terverifikasi payment gateway (Midtrans)
    health/                   # Cek kesehatan aplikasi & koneksi PostgreSQL
    admin/*                   # Seluruh API operasional admin + audit logging
components/
  LandingClient.tsx           # Landing page & live tracking
  BookingModal.tsx            # Booking wizard 3 langkah + GPS pick-up + QRIS + bukti bayar
  PromoAnnouncementBar.tsx    # Banner promo berkarakter dengan maskot animasi
  admin/                      # Komponen interaktif 9 modul admin + auto-grow textarea
lib/
  prisma.ts                   # Koneksi tunggal Prisma Client
  permissions.ts              # Matriks hak akses OWNER / ADMIN / STAFF
  authorization.ts            # Guard RBAC live untuk API & halaman Server Component
  host.ts                     # Deteksi domain publik & subdomain admin
  validation.ts               # Skema Zod & perhitungan harga server-side
  promo.ts                    # Evaluasi & hitung diskon promo
  qris.ts                     # Konverter EMVCo QRIS GoPay Merchant + kode unik + CRC16
  payment-gateway.ts          # Integrasi QRIS Midtrans + verifikasi signature SHA-512
  rate-limit.ts               # Pembatas request berbasis sliding window
  audit.ts                    # Pencatat ActivityLog
  notifications.ts            # Pengirim notifikasi WhatsApp/webhook (non-blocking)
prisma/
  schema.prisma               # Skema database PostgreSQL lengkap + index
  seed.ts                     # Data awal layanan, artikel blog, & pengaturan toko
scripts/
  create-owner.ts             # Script bootstrap akun Owner pertama
tests/                        # Automated test suite (Vitest)
middleware.ts                 # Pemetaan subdomain admin & pengaman aset statis
```

---

## Checklist Singkat Sebelum Naik ke Production

1. **Hubungkan kedua domain** (`bersihinnih.com` dan `admin.bersihinnih.com`) ke proyek Next.js yang sama, lalu atur DNS sesuai panduan platform hosting (Vercel / VPS / Docker).
2. **Atur Environment Variables production:** `DATABASE_URL` (PostgreSQL managed + backup otomatis), `AUTH_SECRET` acak baru yang kuat, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL`, dan `ADMIN_DOMAIN`.
3. **Jalankan migrasi produksi** lewat `npm run db:deploy`, lalu isi data awal (`npm run db:seed`) dan buat akun owner (`npm run db:seed-owner`).
4. **Pilih Metode QRIS:**
   - **Cara cepat (QRIS GoPay Merchant):** Login sebagai `OWNER` → **Settings & users** → upload gambar QRIS GoPay Merchant kamu → otomatis aktif dengan nominal pas & kode unik `+Rp1–Rp299`.
   - **Cara otomatis penuh (Midtrans):** Isi `MIDTRANS_SERVER_KEY` dan `MIDTRANS_IS_PRODUCTION=true`, lalu daftarkan URL webhook `https://bersihinnih.com/api/payments/webhook` di dashboard Midtrans.
5. **Atur Peta & Info Toko:** Login sebagai `OWNER`, masuk ke **Settings & users**, lalu masukkan alamat lengkap dan koordinat Google Maps toko agar peta Drop-off tampil akurat.
6. **Penyimpanan Foto di Serverless:** Jika hosting kamu memakai sistem file sementara (seperti Vercel Serverless), arahkan endpoint `/api/uploads` ke object storage permanen (misalnya Cloudflare R2, AWS S3, atau Supabase Storage) agar foto unggahan pelanggan tersimpan permanen.
