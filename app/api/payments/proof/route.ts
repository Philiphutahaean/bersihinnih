import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import { submitPaymentProofSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`payment-proof:${ip}`, {
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan unggah bukti bayar. Coba lagi sebentar." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = submitPaymentProofSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data bukti bayar tidak valid." },
      { status: 400 },
    );
  }

  await expireAndCleanupOrders();

  const code = parsed.data.bookingNumber.trim().toUpperCase();
  const order = await prisma.order.findFirst({
    where: { bookingNumber: { equals: code, mode: "insensitive" } },
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!order || !order.payments[0]) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 },
    );
  }

  const latestPayment = order.payments[0];
  if (order.status === "CANCELLED" || latestPayment.status === "EXPIRED") {
    return NextResponse.json(
      {
        error:
          "Batas waktu pembayaran 5 menit telah habis dan pesanan otomatis dibatalkan. Silakan buat booking baru.",
      },
      { status: 400 },
    );
  }
  if (latestPayment.status === "PAID") {
    return NextResponse.json(
      { error: "Pembayaran untuk pesanan ini sudah terkonfirmasi lunas." },
      { status: 400 },
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: latestPayment.id },
      data: {
        proofUrl: parsed.data.proofUrl,
        status: "PENDING",
      },
    });

    await tx.trackingEvent.create({
      data: {
        orderId: order.id,
        status: order.status,
        title: "Bukti pembayaran diunggah",
        description:
          "Customer telah mengunggah bukti pembayaran dan menunggu verifikasi admin.",
      },
    });

    return payment;
  });

  return NextResponse.json({
    ok: true,
    payment: {
      id: updated.id,
      status: updated.status,
      proofUrl: updated.proofUrl,
    },
  });
}
