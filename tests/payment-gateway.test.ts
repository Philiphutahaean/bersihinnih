import crypto from "crypto";
import { describe, expect, it } from "vitest";
import {
  mapMidtransStatus,
  verifyMidtransSignature,
} from "@/lib/payment-gateway";

describe("Midtrans payment verification", () => {
  const serverKey = "SB-Mid-server-test-secret-key";

  it("verifies valid SHA-512 webhook signature and rejects tampered payloads", () => {
    const orderId = "BNH-202612-ABCDEF-1";
    const statusCode = "200";
    const grossAmount = "25000.00";
    const signatureKey = crypto
      .createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex");

    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey,
        serverKey,
      }),
    ).toBe(true);

    // Tampered amount must fail
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount: "1000.00",
        signatureKey,
        serverKey,
      }),
    ).toBe(false);

    // Wrong signature must fail
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: "0".repeat(128),
        serverKey,
      }),
    ).toBe(false);
  });

  it("maps Midtrans transaction statuses cleanly", () => {
    expect(mapMidtransStatus("settlement")).toBe("PAID");
    expect(mapMidtransStatus("capture", "accept")).toBe("PAID");
    expect(mapMidtransStatus("capture", "challenge")).toBe("PENDING");
    expect(mapMidtransStatus("pending")).toBe("PENDING");
    expect(mapMidtransStatus("expire")).toBe("EXPIRED");
    expect(mapMidtransStatus("deny")).toBe("FAILED");
    expect(mapMidtransStatus("refund")).toBe("REFUNDED");
  });
});
