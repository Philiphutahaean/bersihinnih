import { describe, expect, it } from "vitest";
import {
  computePaymentExpiresAt,
  isPaymentExpired,
  PAYMENT_EXPIRY_MINUTES,
} from "@/lib/order-expiry";

describe("5-minute payment expiration logic", () => {
  it("sets 5-minute expiry for QRIS and BANK_TRANSFER, but null for CASH", () => {
    const now = new Date("2026-12-05T12:00:00.000Z");
    const qrisExp = computePaymentExpiresAt("QRIS", now);
    const bankExp = computePaymentExpiresAt("BANK_TRANSFER", now);
    const cashExp = computePaymentExpiresAt("CASH", now);

    expect(PAYMENT_EXPIRY_MINUTES).toBe(5);
    expect(qrisExp?.toISOString()).toBe("2026-12-05T12:05:00.000Z");
    expect(bankExp?.toISOString()).toBe("2026-12-05T12:05:00.000Z");
    expect(cashExp).toBeNull();
  });

  it("detects expired UNPAID QRIS/transfer payments while sparing CASH and PENDING/PAID", () => {
    const createdAt = new Date("2026-12-05T12:00:00.000Z");
    const expiresAt = new Date("2026-12-05T12:05:00.000Z");
    const before = new Date("2026-12-05T12:04:59.000Z");
    const after = new Date("2026-12-05T12:05:01.000Z");

    expect(
      isPaymentExpired(
        { method: "QRIS", status: "UNPAID", expiresAt, createdAt },
        before,
      ),
    ).toBe(false);

    expect(
      isPaymentExpired(
        { method: "QRIS", status: "UNPAID", expiresAt, createdAt },
        after,
      ),
    ).toBe(true);

    // Proof already uploaded (PENDING) must NOT auto-expire
    expect(
      isPaymentExpired(
        { method: "QRIS", status: "PENDING", expiresAt, createdAt },
        after,
      ),
    ).toBe(false);

    // CASH must NOT auto-expire
    expect(
      isPaymentExpired(
        { method: "CASH", status: "UNPAID", expiresAt: null, createdAt },
        after,
      ),
    ).toBe(false);
  });
});
