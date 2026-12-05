import crypto from "crypto";
import type { PaymentStatus } from "@prisma/client";

export interface QrisCreateRequest {
  orderId: string;
  bookingNumber: string;
  amount: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
}

export interface QrisCreateResponse {
  configured: boolean;
  provider?: string;
  providerReference?: string;
  qrCodeUrl?: string;
  paymentUrl?: string;
  expiresAt?: Date;
  rawPayload?: Record<string, unknown>;
  error?: string;
}

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY?.trim());
}

/**
 * Create a dynamic QRIS transaction via Midtrans Core API.
 * Strictly never fakes QRIS codes when credentials are not configured.
 */
export async function createDynamicQris(
  req: QrisCreateRequest,
): Promise<QrisCreateResponse> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    return { configured: false };
  }

  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const baseUrl = isProd
    ? "https://api.midtrans.com/v2/charge"
    : "https://api.sandbox.midtrans.com/v2/charge";

  const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
  const providerOrderId = `${req.bookingNumber}-${Date.now().toString(36).toUpperCase()}`;

  try {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        payment_type: "qris",
        transaction_details: {
          order_id: providerOrderId,
          gross_amount: req.amount,
        },
        customer_details: {
          first_name: req.customerName,
          phone: req.customerPhone,
          email: req.customerEmail || undefined,
        },
      }),
    });

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok) {
      return {
        configured: true,
        provider: "midtrans",
        error: String(data.status_message ?? "Gagal membuat transaksi QRIS."),
        rawPayload: data,
      };
    }

    const actions = Array.isArray(data.actions)
      ? (data.actions as Array<{ name?: string; url?: string }>)
      : [];
    const qrAction = actions.find((a) => a.name === "generate-qr-code");

    const expiryTime =
      typeof data.expiry_time === "string"
        ? new Date(data.expiry_time.replace(" ", "T") + "+07:00")
        : new Date(Date.now() + 15 * 60 * 1000);

    return {
      configured: true,
      provider: "midtrans",
      providerReference: providerOrderId,
      qrCodeUrl: qrAction?.url,
      paymentUrl: qrAction?.url,
      expiresAt: Number.isNaN(expiryTime.getTime()) ? undefined : expiryTime,
      rawPayload: data,
    };
  } catch (error) {
    return {
      configured: true,
      provider: "midtrans",
      error:
        error instanceof Error ? error.message : "Koneksi ke gateway gagal.",
    };
  }
}

/**
 * Verifies Midtrans webhook signature:
 * SHA512(order_id + status_code + gross_amount + serverKey)
 */
export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey?: string;
}): boolean {
  const key = (params.serverKey ?? process.env.MIDTRANS_SERVER_KEY ?? "").trim();
  if (!key || !params.signatureKey) return false;

  const expected = crypto
    .createHash("sha512")
    .update(`${params.orderId}${params.statusCode}${params.grossAmount}${key}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(params.signatureKey.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string,
): PaymentStatus {
  const status = transactionStatus.toLowerCase();
  if (status === "settlement") return "PAID";
  if (status === "capture") {
    return fraudStatus?.toLowerCase() === "challenge" ? "PENDING" : "PAID";
  }
  if (status === "pending") return "PENDING";
  if (status === "expire") return "EXPIRED";
  if (status === "refund" || status === "partial_refund") return "REFUNDED";
  if (status === "deny" || status === "cancel" || status === "failure") {
    return "FAILED";
  }
  return "PENDING";
}
