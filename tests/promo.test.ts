import { describe, expect, it } from "vitest";
import {
  evaluatePromo,
  formatPromoBenefit,
  isPromoCurrentlyLive,
  normalizePromoCode,
  type EvaluablePromo,
} from "@/lib/promo";
import { hasPermission } from "@/lib/permissions";
import { blogPostSchema, promoSchema, serviceSchema, updatePromoSchema } from "@/lib/validation";

const basePromo: EvaluablePromo = {
  id: "promo-1",
  code: "FRESH20",
  title: "Promo Fresh",
  bannerText: "Diskon 20% semua layanan",
  badgeLabel: "PROMO SPESIAL",
  discountType: "PERCENT",
  discountValue: 20,
  maxDiscount: 10000,
  minOrder: 20000,
  maxUses: 50,
  usedCount: 5,
  startsAt: null,
  endsAt: null,
  isActive: true,
  showInBanner: true,
};

describe("promo evaluation & validation", () => {
  it("calculates percentage discount with maxDiscount cap and fixed discount", () => {
    const res1 = evaluatePromo(basePromo, 25000);
    expect(res1).toEqual({
      valid: true,
      discount: 5000,
      benefitLabel: "Diskon 20% (maks. Rp10.000)",
    });

    // Hits maxDiscount cap at 10,000 when 20% of 100,000 = 20,000
    const res2 = evaluatePromo(basePromo, 100000);
    expect(res2.valid).toBe(true);
    if (res2.valid) expect(res2.discount).toBe(10000);

    // Fixed discount never exceeds subtotal
    const fixedPromo: EvaluablePromo = {
      ...basePromo,
      discountType: "FIXED",
      discountValue: 30000,
      maxDiscount: null,
      minOrder: 0,
    };
    const res3 = evaluatePromo(fixedPromo, 20000);
    expect(res3.valid).toBe(true);
    if (res3.valid) expect(res3.discount).toBe(20000);
    expect(formatPromoBenefit(fixedPromo)).toBe("Potongan Rp30.000");
  });

  it("rejects inactive, expired, not-yet-started, minOrder, and exhausted promos", () => {
    const now = new Date("2026-12-05T10:00:00Z");

    expect(evaluatePromo({ ...basePromo, isActive: false }, 25000, now).valid).toBe(false);
    expect(evaluatePromo(basePromo, 15000, now).valid).toBe(false);
    expect(evaluatePromo({ ...basePromo, usedCount: 50 }, 25000, now).valid).toBe(false);
    expect(
      evaluatePromo(
        { ...basePromo, startsAt: new Date("2026-12-10T00:00:00Z") },
        25000,
        now,
      ).valid,
    ).toBe(false);
    expect(
      evaluatePromo(
        { ...basePromo, endsAt: new Date("2026-12-01T00:00:00Z") },
        25000,
        now,
      ).valid,
    ).toBe(false);

    expect(isPromoCurrentlyLive(basePromo, now)).toBe(true);
    expect(isPromoCurrentlyLive({ ...basePromo, usedCount: 50 }, now)).toBe(false);
    expect(normalizePromoCode("  fresh 20 ")).toBe("FRESH20");
  });

  it("validates promoSchema and RBAC promos:manage permissions", () => {
    expect(hasPermission("OWNER", "promos:manage")).toBe(true);
    expect(hasPermission("ADMIN", "promos:manage")).toBe(true);
    expect(hasPermission("STAFF", "promos:manage")).toBe(false);

    expect(
      promoSchema.safeParse({
        code: "hemat15",
        title: "Promo Hemat",
        bannerText: "Diskon 15% untuk cuci sepatu minggu ini!",
        discountType: "PERCENT",
        discountValue: 15,
      }).success,
    ).toBe(true);

    // Percent > 100 must fail
    expect(
      promoSchema.safeParse({
        code: "OVER150",
        title: "Invalid",
        bannerText: "Diskon lebih dari seratus persen",
        discountType: "PERCENT",
        discountValue: 150,
      }).success,
    ).toBe(false);

    // Partial updates (toggle showInBanner / isActive) must work without throwing in Zod v4
    expect(updatePromoSchema.safeParse({ showInBanner: false }).success).toBe(true);
    expect(updatePromoSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(
      updatePromoSchema.safeParse({ discountType: "PERCENT", discountValue: 150 })
        .success,
    ).toBe(false);

    // Ensure service & blog partial updates also work cleanly in Zod v4
    expect(serviceSchema.partial().safeParse({ isActive: false }).success).toBe(true);
    expect(blogPostSchema.partial().safeParse({ isPublished: true }).success).toBe(true);
  });
});
