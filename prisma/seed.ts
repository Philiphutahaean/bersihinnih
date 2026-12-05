import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const defaultServices = [
  {
    name: "Standard Cleaning",
    slug: "standard-cleaning",
    description:
      "Perawatan dasar untuk sepatu harian yang membutuhkan penyegaran.",
    price: 20000,
    imageUrl:
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85",
    features: [
      "Pembersihan kotoran ringan",
      "Perawatan bagian luar sepatu",
      "Finishing bersih dan rapi",
    ],
    tone: "mint",
    isPopular: false,
    sortOrder: 1,
    isActive: true,
  },
  {
    name: "Premium Cleaning",
    slug: "premium-cleaning",
    description:
      "Pembersihan lebih detail untuk menjaga sepatu tetap terlihat terawat.",
    price: 25000,
    imageUrl:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=85",
    features: [
      "Pembersihan lebih menyeluruh",
      "Perhatian ekstra pada detail",
      "Finishing lebih maksimal",
    ],
    tone: "yellow",
    isPopular: true,
    sortOrder: 2,
    isActive: true,
  },
  {
    name: "Deep Cleaning",
    slug: "deep-cleaning",
    description:
      "Perawatan menyeluruh untuk sepatu yang membutuhkan perhatian ekstra.",
    price: 35000,
    imageUrl:
      "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=900&q=85",
    features: [
      "Pembersihan mendalam",
      "Perawatan detail sepatu",
      "Final check sebelum dikembalikan",
    ],
    tone: "coral",
    isPopular: false,
    sortOrder: 3,
    isActive: true,
  },
];

const defaultPosts = [
  {
    slug: "cara-merawat-sepatu-agar-tetap-bersih-lebih-lama",
    category: "SHOE CARE",
    readLabel: "Tips perawatan",
    title: "Cara merawat sepatu agar tetap bersih lebih lama",
    excerpt:
      "Langkah sederhana setelah memakai sepatu sehari-hari agar tidak cepat kusam, berbau, atau meninggalkan noda membandel.",
    content: `Merawat sepatu sebenarnya tidak perlu ribet. Kebiasaan kecil setelah kamu selesai beraktivitas di kampus atau di luar ruangan justru sangat menentukan seberapa awet sepatu kesayanganmu.

1. Bersihkan debu setelah dipakai
Gunakan sikat berbulu lembut atau kain mikrofiber kering untuk menyapu debu pada bagian upper dan midsole sebelum masuk rak sepatu. Debu yang dibiarkan menumpuk dan terkena lembap akan berubah menjadi noda membandel.

2. Jangan langsung disimpan dalam keadaan lembap
Setelah kehujanan atau dipakai olahraga, lepaskan insole dan tali sepatu, lalu angin-anginkan di tempat teduh dengan sirkulasi udara yang baik. Hindari menjemur langsung di bawah terik matahari karena bisa merusak lem dan memudarkan warna material.

3. Gunakan shoe tree atau kertas koran kering
Mengisi bagian dalam sepatu dengan shoe tree atau kertas bersih membantu menjaga bentuk toebox tetap rapi sekaligus menyerap sisa kelembapan.

4. Jadwalkan pembersihan rutin
Untuk sepatu harian, perawatan ringan setiap 2–4 minggu sekali membantu mencegah kotoran masuk terlalu dalam ke serat kain atau suede.`,
    coverImage:
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85",
    isPublished: true,
    publishedAt: new Date("2026-11-15T08:00:00.000Z"),
  },
  {
    slug: "kenali-material-sepatu-sebelum-membersihkannya",
    category: "EDUCATION",
    readLabel: "Panduan pemula",
    title: "Kenali material sepatu sebelum membersihkannya",
    excerpt:
      "Canvas, mesh, leather, hingga suede punya karakter berbeda. Kenali cara aman merawat tiap material agar sepatu tidak rusak.",
    content: `Salah satu kesalahan paling umum saat mencuci sepatu sendiri adalah memperlakukan semua material dengan cara yang sama. Padahal, deterjen keras atau sikat kasar bisa membuat material tertentu cepat rusak.

Canvas & Knit
Material ini cukup fleksibel, tetapi mudah menyerap noda dan bisa menguning jika sisa sabun tidak dibilas tuntas. Gunakan cairan pembersih khusus sepatu dan sikat medium-soft dengan gerakan memutar lembut.

Mesh & Running Shoes
Mesh memiliki pori-pori halus untuk sirkulasi udara. Hindari menyikat terlalu keras agar serat tidak tertarik atau berbulu.

Leather & Synthetic Leather
Kulit tidak boleh direndam air. Cukup lap menggunakan kain lembap dan cleaner khusus kulit, lalu keringkan segera agar permukaannya tidak retak.

Suede & Nubuck
Material ini paling sensitif terhadap air. Gunakan dry brush dan suede eraser untuk noda ringan, atau serahkan ke tim profesional saat terkena noda berat agar teksturnya tetap lembut.`,
    coverImage:
      "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?w=900&q=85",
    isPublished: true,
    publishedAt: new Date("2026-11-22T08:00:00.000Z"),
  },
  {
    slug: "di-balik-proses-perawatan-sepatu-bersihinnih",
    category: "BEHIND THE CLEAN",
    readLabel: "Cerita tim",
    title: "Di balik proses perawatan sepatu Bersihinnih",
    excerpt:
      "Bagaimana setiap pasang sepatu yang masuk ke Bersihinnih diperiksa, dibersihkan bertahap, hingga melewati tahap quality check.",
    content: `Setiap sepatu punya cerita dan kondisi yang berbeda. Karena itu, di Bersihinnih kami tidak pernah menggunakan metode asal cepat yang berisiko merusak material.

Tahap 1 — Inspeksi Material & Kondisi
Begitu sepatu diterima, tim kami mencatat jenis material, bagian yang bernoda berat, kondisi lem, hingga catatan khusus dari pemilik sepatu.

Tahap 2 — Pembersihan Bertahap
Tali dan insole dipisahkan jika diperlukan. Bagian outsole, midsole, hingga upper dibersihkan menggunakan jenis sikat dan formula pembersih yang sesuai dengan materialnya.

Tahap 3 — Pengeringan Aman & Quality Check
Sepatu dikeringkan dengan teknik yang aman tanpa merusak struktur dan warna. Sebelum dinyatakan siap diambil atau diantar kembali, setiap pasang selalu melewati pemeriksaan akhir agar hasilnya benar-benar rapi dan fresh.`,
    coverImage:
      "https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=900&q=85",
    isPublished: true,
    publishedAt: new Date("2026-12-01T08:00:00.000Z"),
  },
];

async function main() {
  for (const service of defaultServices) {
    await prisma.service.upsert({
      where: { slug: service.slug },
      update: {
        name: service.name,
        description: service.description,
        price: service.price,
        imageUrl: service.imageUrl,
        features: service.features,
        tone: service.tone,
        isPopular: service.isPopular,
        sortOrder: service.sortOrder,
        isActive: service.isActive,
      },
      create: service,
    });
  }

  for (const post of defaultPosts) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {
        category: post.category,
        readLabel: post.readLabel,
        title: post.title,
        excerpt: post.excerpt,
        content: post.content,
        coverImage: post.coverImage,
        isPublished: post.isPublished,
        publishedAt: post.publishedAt,
      },
      create: post,
    });
  }

  const envLat = process.env.NEXT_PUBLIC_STORE_LAT
    ? Number(process.env.NEXT_PUBLIC_STORE_LAT)
    : -6.80342514679872;
  const envLng = process.env.NEXT_PUBLIC_STORE_LNG
    ? Number(process.env.NEXT_PUBLIC_STORE_LNG)
    : 107.5809627451865;

  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "Bersihinnih",
      storeAddress:
        process.env.NEXT_PUBLIC_STORE_ADDRESS ||
        "Area sekitar UNAI, Parongpong, Bandung Barat",
      storeLat: Number.isFinite(envLat) ? envLat : -6.80342514679872,
      storeLng: Number.isFinite(envLng) ? envLng : 107.5809627451865,
      pickupFee: 5000,
      operatingHours: "Senin – Sabtu, 09.00 – 20.00 WIB",
    },
  });

  await prisma.promo.upsert({
    where: { code: "FRESH20" },
    update: {},
    create: {
      code: "FRESH20",
      title: "Promo Fresh Steps UNAI",
      bannerText:
        "Diskon 20% (maks. Rp10.000) untuk semua layanan cuci sepatu! Pakai kode FRESH20 saat booking.",
      badgeLabel: "PROMO SPESIAL",
      discountType: "PERCENT",
      discountValue: 20,
      maxDiscount: 10000,
      minOrder: 20000,
      maxUses: 100,
      isActive: true,
      showInBanner: true,
    },
  });

  console.log("Seed selesai: layanan, artikel blog, pengaturan toko, dan promo siap.");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
