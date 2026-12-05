import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { mapMidtransStatus, verifyMidtransSignature } from "@/lib/payment-gateway";
import { sendOrderNotification } from "@/lib/notifications";

interface MidtransWebhookPayload {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  settlement_time?: string;
}

export async function POST(request: Request) {
  let payload: MidtransWebhookPayload;
  try {
    payload = (await request.json()) as MidtransWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const orderId = String(payload.order_id ?? "");
  const statusCode = String(payload.status_code ?? "");
  const grossAmount = String(payload.gross_amount ?? "");
  const signatureKey = String(payload.signature_key ?? "");
  const transactionStatus = String(payload.transaction_status ?? "");

  if (!orderId || !statusCode || !grossAmount || !signatureKey || !transactionStatus) {
    return NextResponse.json({ error: "Missing required webhook fields" }, { status: 400 });
  }

  const validSignature = verifyMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    signatureKey,
  });

  if (!validSignature) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payment = await prisma.payment.findUnique({
    where: { providerReference: orderId },
    include: {
      order: { include: { customer: true } },
    },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment reference not found" }, { status: 404 });
  }

  const paidAmount = Math.round(Number(grossAmount));
  if (!Number.isFinite(paidAmount) || paidAmount !== payment.amount) {
    return NextResponse.json({ error: "Gross amount mismatch" }, { status: 400 });
  }

  const nextStatus = mapMidtransStatus(transactionStatus, payload.fraud_status);

  // Idempotent guard: already PAID stays PAID unless explicitly refunded
  if (payment.status === "PAID" && nextStatus === "PAID") {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const paidAt =
    nextStatus === "PAID"
      ? payload.settlement_time
        ? new Date(payload.settlement_time.replace(" ", "T") + "+07:00")
        : new Date()
      : payment.paidAt;

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: nextStatus,
        paidAt: paidAt && !Number.isNaN(paidAt.getTime()) ? paidAt : new Date(),
        rawPayload: payload as unknown as Prisma.InputJsonValue,
      },
    });

    if (nextStatus === "PAID" && payment.order.status === "PENDING_PAYMENT") {
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: "PAID" },
      });

      await tx.trackingEvent.create({
        data: {
          orderId: payment.orderId,
          status: "PAID",
          title: "Pembayaran QRIS terverifikasi",
          description: "Pembayaran telah diterima dan diverifikasi otomatis oleh payment gateway.",
        },
      });
    }
  });

  if (nextStatus === "PAID") {
    void sendOrderNotification({
      phone: payment.order.customer.phone,
      bookingNumber: payment.order.bookingNumber,
      message: `Pembayaran untuk pesanan ${payment.order.bookingNumber} sudah terverifikasi! Terima kasih telah memilih Bersihinnih.`,
    });
  }

  return NextResponse.json({ ok: true, status: nextStatus });
}
