import { describe, expect, it } from "vitest";
import {
  calculateOrderTotals,
  createBookingSchema,
  createUserSchema,
  generateBookingNumber,
  maskPhone,
  normalizePhone,
  slugify,
} from "@/lib/validation";

describe("validation and domain helpers", () => {
  it("normalizes and masks Indonesian phone numbers", () => {
    expect(normalizePhone("+62 812-3456-7890")).toBe("081234567890");
    expect(normalizePhone("628123456789")).toBe("08123456789");
    expect(normalizePhone("081234567890")).toBe("081234567890");
    expect(maskPhone("081234567890")).toBe("0812****890");
  });

  it("generates BNH-YYYYMM-XXXXXX booking numbers and slugs", () => {
    const code = generateBookingNumber(new Date("2026-12-05T00:00:00Z"));
    expect(code).toMatch(/^BNH-202612-[0-9A-F]{6}$/);
    expect(slugify("Deep Cleaning Sepatu Suede!")).toBe(
      "deep-cleaning-sepatu-suede",
    );
  });

  it("calculates server-side order totals with pickup fee only for PICKUP", () => {
    expect(
      calculateOrderTotals({
        unitPrice: 25000,
        quantity: 2,
        handoverMethod: "DROPOFF",
        storePickupFee: 5000,
      }),
    ).toEqual({ subtotal: 50000, pickupFee: 0, discount: 0, total: 50000 });

    expect(
      calculateOrderTotals({
        unitPrice: 25000,
        quantity: 2,
        handoverMethod: "PICKUP",
        storePickupFee: 5000,
      }),
    ).toEqual({ subtotal: 50000, pickupFee: 5000, discount: 0, total: 55000 });
  });

  it("validates booking payloads and requires pickupAddress for PICKUP", () => {
    const validDropoff = createBookingSchema.safeParse({
      customerName: "Budi Santoso",
      customerPhone: "+6281234567890",
      serviceId: "premium-cleaning",
      shoeType: "Sneakers",
      quantity: 1,
      handoverMethod: "DROPOFF",
      paymentMethod: "QRIS",
    });
    expect(validDropoff.success).toBe(true);

    const missingPickupAddr = createBookingSchema.safeParse({
      customerName: "Budi Santoso",
      customerPhone: "081234567890",
      serviceId: "premium-cleaning",
      shoeType: "Sneakers",
      quantity: 1,
      handoverMethod: "PICKUP",
      pickupAddress: "",
      paymentMethod: "CASH",
    });
    expect(missingPickupAddr.success).toBe(false);
  });

  it("enforces minimum 12-char password on user creation", () => {
    expect(
      createUserSchema.safeParse({
        name: "Staff Baru",
        email: "STAFF@BERSIHINNIH.COM",
        password: "short",
        role: "STAFF",
      }).success,
    ).toBe(false);

    const ok = createUserSchema.safeParse({
      name: "Staff Baru",
      email: "STAFF@BERSIHINNIH.COM",
      password: "StrongPassword123!",
      role: "STAFF",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("staff@bersihinnih.com");
    }
  });
});
