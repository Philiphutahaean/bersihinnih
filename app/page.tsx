import { prisma } from "@/lib/prisma";
import { formatPromoBenefit, isPromoCurrentlyLive } from "@/lib/promo";
import type { BannerPromo } from "@/components/PromoAnnouncementBar";
import LandingClient, {
  type LandingPost,
  type LandingService,
  type LandingStoreConfig,
} from "@/components/LandingClient";

export const dynamic = "force-dynamic";

const fallbackServices: LandingService[] = [
  {
    id: "standard-cleaning",
    slug: "standard-cleaning",
    name: "Standard Cleaning",
    price: 20000,
    description:
      "Perawatan dasar untuk sepatu harian yang membutuhkan penyegaran.",
    features: [
      "Pembersihan kotoran ringan",
      "Perawatan bagian luar sepatu",
      "Finishing bersih dan rapi",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85",
    tone: "mint",
    isPopular: false,
  },
  {
    id: "premium-cleaning",
    slug: "premium-cleaning",
    name: "Premium Cleaning",
    price: 25000,
    description:
      "Pembersihan lebih detail untuk menjaga sepatu tetap terlihat terawat.",
    features: [
      "Pembersihan lebih menyeluruh",
      "Perhatian ekstra pada detail",
      "Finishing lebih maksimal",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=85",
    tone: "yellow",
    isPopular: true,
  },
  {
    id: "deep-cleaning",
    slug: "deep-cleaning",
    name: "Deep Cleaning",
    price: 35000,
    description:
      "Perawatan menyeluruh untuk sepatu yang membutuhkan perhatian ekstra.",
    features: [
      "Pembersihan mendalam",
      "Perawatan detail sepatu",
      "Final check sebelum dikembalikan",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=900&q=85",
    tone: "coral",
    isPopular: false,
  },
];

const fallbackPosts: LandingPost[] = [
  {
    id: "fallback-1",
    slug: "cara-merawat-sepatu-agar-tetap-bersih-lebih-lama",
    category: "SHOE CARE",
    title: "Cara merawat sepatu agar tetap bersih lebih lama",
    readLabel: "Tips perawatan",
    coverImage:
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85",
  },
  {
    id: "fallback-2",
    slug: "kenali-material-sepatu-sebelum-membersihkannya",
    category: "EDUCATION",
    title: "Kenali material sepatu sebelum membersihkannya",
    readLabel: "Panduan pemula",
    coverImage:
      "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?w=900&q=85",
  },
  {
    id: "fallback-3",
    slug: "di-balik-proses-perawatan-sepatu-bersihinnih",
    category: "BEHIND THE CLEAN",
    title: "Di balik proses perawatan sepatu Bersihinnih",
    readLabel: "Cerita tim",
    coverImage:
      "https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=900&q=85",
  },
];

export default async function Home() {
  let services: LandingService[] = fallbackServices;
  let posts: LandingPost[] = fallbackPosts;
  let bannerPromos: BannerPromo[] = [];
  let storeConfig: LandingStoreConfig = {
    storeAddress:
      process.env.NEXT_PUBLIC_STORE_ADDRESS ||
      "Lokasi toko Bersihinnih akan ditampilkan di sini",
    storeLat: process.env.NEXT_PUBLIC_STORE_LAT
      ? Number(process.env.NEXT_PUBLIC_STORE_LAT)
      : null,
    storeLng: process.env.NEXT_PUBLIC_STORE_LNG
      ? Number(process.env.NEXT_PUBLIC_STORE_LNG)
      : null,
    pickupFee: 0,
    instagramUrl: null,
    whatsappNumber: null,
    operatingHours: null,
  };

  try {
    const [dbServices, dbPosts, dbSetting, dbPromos] = await Promise.all([
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.blogPost.findMany({
        where: { isPublished: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 3,
      }),
      prisma.storeSetting.findUnique({ where: { id: "default" } }),
      prisma.promo.findMany({
        where: { isActive: true, showInBanner: true },
        orderBy: [{ createdAt: "desc" }],
      }),
    ]);

    bannerPromos = dbPromos
      .filter((p) => isPromoCurrentlyLive(p))
      .map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        bannerText: p.bannerText,
        badgeLabel: p.badgeLabel,
        benefitLabel: formatPromoBenefit(p),
      }));

    if (dbServices.length > 0) {
      services = dbServices.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        price: s.price,
        description: s.description,
        features: s.features,
        imageUrl:
          s.imageUrl ||
          "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=85",
        tone: s.tone || "mint",
        isPopular: s.isPopular,
      }));
    }

    if (dbPosts.length > 0) {
      posts = dbPosts.map((p) => ({
        id: p.id,
        slug: p.slug,
        category: p.category,
        title: p.title,
        readLabel: p.readLabel,
        coverImage:
          p.coverImage ||
          "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85",
      }));
    }

    if (dbSetting) {
      storeConfig = {
        storeAddress:
          dbSetting.storeAddress ||
          process.env.NEXT_PUBLIC_STORE_ADDRESS ||
          "Lokasi toko Bersihinnih akan ditampilkan di sini",
        storeLat:
          dbSetting.storeLat ??
          (process.env.NEXT_PUBLIC_STORE_LAT
            ? Number(process.env.NEXT_PUBLIC_STORE_LAT)
            : null),
        storeLng:
          dbSetting.storeLng ??
          (process.env.NEXT_PUBLIC_STORE_LNG
            ? Number(process.env.NEXT_PUBLIC_STORE_LNG)
            : null),
        pickupFee: dbSetting.pickupFee ?? 0,
        instagramUrl: dbSetting.instagramUrl,
        whatsappNumber: dbSetting.whatsappNumber,
        operatingHours: dbSetting.operatingHours,
      };
    }
  } catch {
    // Graceful fallback when DB is temporarily unreachable
  }

  return (
    <LandingClient
      services={services}
      posts={posts}
      storeConfig={storeConfig}
      bannerPromos={bannerPromos}
    />
  );
}
