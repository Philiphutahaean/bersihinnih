import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { manualPaymentUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("payments:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = manualPaymentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Status pembayaran tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.payment.findUnique({
    where: { id },
    include: { order: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Data pembayaran tidak ditemukan." }, { status: 404 });
  }

  // Enforce README rule: dynamic QRIS linked to Midtrans gateway must only be marked PAID via verified webhook
  if (
    existing.method === "QRIS" &&
    existing.provider === "midtrans" &&
    parsed.data.status === "PAID"
  ) {
    return NextResponse.json(
      {
        error:
          "Pembayaran QRIS dari Midtrans hanya boleh diubah ke PAID melalui verifikasi webhook otomatis.",
      },
      { status: 400 },
    );
  }

  const nextStatus = parsed.data.status;

  const updated = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id },
      data: {
        status: nextStatus,
        paidAt: nextStatus === "PAID" ? new Date() : existing.paidAt,
      },
    });

    if (nextStatus === "PAID" && existing.order.status === "PENDING_PAYMENT") {
      await tx.order.update({
        where: { id: existing.orderId },
        data: { status: "PAID" },
      });

      await tx.trackingEvent.create({
        data: {
          orderId: existing.orderId,
          status: "PAID",
          title: "Pembayaran terkonfirmasi",
          description:
            parsed.data.note ||
            `Pembayaran ${existing.method} diverifikasi oleh ${authResult.actor.name}.`,
        },
      });
    }

    return payment;
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "PAYMENT_STATUS_UPDATED",
    entityType: "Payment",
    entityId: id,
    metadata: {
      bookingNumber: existing.order.bookingNumber,
      method: existing.method,
      from: existing.status,
      to: nextStatus,
      note: parsed.data.note || null,
    },
  });

  return NextResponse.json({ payment: updated });
}
