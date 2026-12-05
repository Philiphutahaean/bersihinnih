import { prisma } from "@/lib/prisma";

export const PAYMENT_EXPIRY_MINUTES = 5;
export const PAYMENT_EXPIRY_MS = PAYMENT_EXPIRY_MINUTES * 60 * 1000;
export const CANCELLED_RETENTION_MS = 24 * 60 * 60 * 1000; // Auto-purge cancelled orders older than 24h

export function computePaymentExpiresAt(
  method: "QRIS" | "BANK_TRANSFER" | "CASH",
  now = new Date(),
): Date | null {
  if (method === "CASH") return null;
  return new Date(now.getTime() + PAYMENT_EXPIRY_MS);
}

export function isPaymentExpired(
  payment: {
    method: "QRIS" | "BANK_TRANSFER" | "CASH";
    status: string;
    expiresAt: Date | null;
    createdAt: Date;
  },
  now = new Date(),
): boolean {
  if (payment.method === "CASH") return false;
  if (payment.status !== "UNPAID") return false;
  const deadline =
    payment.expiresAt ??
    new Date(payment.createdAt.getTime() + PAYMENT_EXPIRY_MS);
  return now.getTime() >= deadline.getTime();
}

/**
 * 1. Auto-cancels PENDING_PAYMENT orders whose non-CASH UNPAID payment passed the 10-minute deadline
 *    (restoring promo quota and freeing unique codes).
 * 2. Permanently purges old CANCELLED orders past retention window (24 hours) so DB never piles up.
 */
export async function expireAndCleanupOrders(now = new Date()) {
  const fallbackCutoff = new Date(now.getTime() - PAYMENT_EXPIRY_MS);

  const overdueOrders = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      payments: {
        some: {
          method: { in: ["QRIS", "BANK_TRANSFER"] },
          status: "UNPAID",
          OR: [
            { expiresAt: { lte: now } },
            { expiresAt: null, createdAt: { lte: fallbackCutoff } },
          ],
        },
      },
    },
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  let cancelledCount = 0;

  for (const order of overdueOrders) {
    const latest = order.payments[0];
    if (!latest || !isPaymentExpired(latest, now)) continue;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED" },
      });

      await tx.payment.update({
        where: { id: latest.id },
        data: { status: "EXPIRED" },
      });

      await tx.trackingEvent.create({
        data: {
          orderId: order.id,
          status: "CANCELLED",
          title: "Pesanan dibatalkan otomatis",
          description: `Batas waktu pembayaran ${PAYMENT_EXPIRY_MINUTES} menit telah berakhir tanpa konfirmasi pembayaran.`,
        },
      });

      if (order.promoId) {
        await tx.promo.updateMany({
          where: { id: order.promoId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    });

    cancelledCount += 1;
  }

  // Permanently delete old CANCELLED orders (> 24 hours old) to keep DB lean
  const purgeCutoff = new Date(now.getTime() - CANCELLED_RETENTION_MS);
  const purged = await prisma.order.deleteMany({
    where: {
      status: "CANCELLED",
      updatedAt: { lte: purgeCutoff },
    },
  });

  return { cancelledCount, purgedCount: purged.count };
}
