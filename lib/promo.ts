import type { DiscountType } from "@prisma/client";
import { formatRupiah } from "@/lib/validation";

export interface EvaluablePromo {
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
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  showInBanner: boolean;
}

export type PromoEvaluation =
  | {
      valid: true;
      discount: number;
      benefitLabel: string;
    }
  | {
      valid: false;
      reason: string;
    };

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function formatPromoBenefit(promo: {
  discountType: DiscountType;
  discountValue: number;
  maxDiscount: number | null;
}): string {
  if (promo.discountType === "PERCENT") {
    return promo.maxDiscount
      ? `Diskon ${promo.discountValue}% (maks. Rp${formatRupiah(promo.maxDiscount)})`
      : `Diskon ${promo.discountValue}%`;
  }
  return `Potongan Rp${formatRupiah(promo.discountValue)}`;
}

export function isPromoCurrentlyLive(
  promo: Pick<
    EvaluablePromo,
    "isActive" | "startsAt" | "endsAt" | "maxUses" | "usedCount"
  >,
  now = new Date(),
): boolean {
  if (!promo.isActive) return false;
  if (promo.startsAt && now < promo.startsAt) return false;
  if (promo.endsAt && now > promo.endsAt) return false;
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) return false;
  return true;
}

export function evaluatePromo(
  promo: EvaluablePromo,
  subtotal: number,
  now = new Date(),
): PromoEvaluation {
  if (!promo.isActive) {
    return { valid: false, reason: "Kode promo sedang tidak aktif." };
  }
  if (promo.startsAt && now < promo.startsAt) {
    return { valid: false, reason: "Promo ini belum dimulai." };
  }
  if (promo.endsAt && now > promo.endsAt) {
    return { valid: false, reason: "Masa berlaku kode promo sudah berakhir." };
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return { valid: false, reason: "Kuota kode promo sudah habis." };
  }
  if (subtotal < promo.minOrder) {
    return {
      valid: false,
      reason: `Minimal transaksi untuk promo ini Rp${formatRupiah(promo.minOrder)}.`,
    };
  }

  let discount = 0;
  if (promo.discountType === "PERCENT") {
    discount = Math.floor((subtotal * promo.discountValue) / 100);
    if (promo.maxDiscount !== null) {
      discount = Math.min(discount, promo.maxDiscount);
    }
  } else {
    discount = promo.discountValue;
  }

  discount = Math.max(0, Math.min(discount, subtotal));

  return {
    valid: true,
    discount,
    benefitLabel: formatPromoBenefit(promo),
  };
}
