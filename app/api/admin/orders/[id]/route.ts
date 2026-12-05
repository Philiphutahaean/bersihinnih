import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { ORDER_STATUS_META } from "@/lib/constants";
import { updateOrderStatusSchema } from "@/lib/validation";
import { sendOrderNotification } from "@/lib/notifications";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("orders:update");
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

  const parsed = updateOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Status tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  const { status, title, description } = parsed.data;
  const meta = ORDER_STATUS_META[status];
  const eventTitle = title || meta.label;
  const eventDescription = description || meta.description;

  const latestPayment = existing.payments[0];
  const shouldSyncPaymentPaid =
    status === "PAID" &&
    latestPayment &&
    latestPayment.status !== "PAID" &&
    latestPayment.provider !== "midtrans" &&
    hasPermission(authResult.actor.role, "payments:manage");

  const updated = await prisma.$transaction(async (tx) => {
    if (shouldSyncPaymentPaid && latestPayment) {
      await tx.payment.update({
        where: { id: latestPayment.id },
        data: { status: "PAID", paidAt: new Date() },
      });
    }

    const order = await tx.order.update({
      where: { id },
      data: {
        status,
        ...(status === "RECEIVED" && !existing.receivedAt
          ? { receivedAt: new Date() }
          : {}),
        ...(status === "COMPLETED" && !existing.completedAt
          ? { completedAt: new Date() }
          : {}),
      },
      include: {
        customer: true,
        items: { include: { service: { select: { name: true } } } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        trackingEvents: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });

    await tx.trackingEvent.create({
      data: {
        orderId: id,
        status,
        title: eventTitle,
        description: eventDescription,
      },
    });

    return order;
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "ORDER_STATUS_UPDATED",
    entityType: "Order",
    entityId: id,
    metadata: {
      bookingNumber: existing.bookingNumber,
      from: existing.status,
      to: status,
      note: eventDescription,
    },
  });

  if (status === "READY" || status === "COMPLETED") {
    void sendOrderNotification({
      phone: existing.customer.phone,
      bookingNumber: existing.bookingNumber,
      message:
        status === "READY"
          ? `Halo ${existing.customer.name}, sepatu kamu (${existing.bookingNumber}) sudah bersih dan siap diambil/diantar!`
          : `Pesanan ${existing.bookingNumber} selesai. Terima kasih telah mempercayakan sepatumu ke Bersihinnih!`,
    });
  }

  return NextResponse.json({ order: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("payments:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { id } = await context.params;
  const existing = await prisma.order.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  if (existing.status !== "CANCELLED") {
    return NextResponse.json(
      { error: "Hanya pesanan berstatus Dibatalkan (CANCELLED) yang boleh dihapus permanen." },
      { status: 400 },
    );
  }

  await prisma.order.delete({ where: { id } });
  await logActivity({
    userId: authResult.actor.id,
    action: "ORDER_DELETED",
    entityType: "Order",
    entityId: id,
    metadata: { bookingNumber: existing.bookingNumber },
  });

  return NextResponse.json({ deleted: true });
}
