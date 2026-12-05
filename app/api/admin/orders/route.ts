import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import { ORDER_STATUS_LIST } from "@/lib/constants";

export async function GET(request: Request) {
  const authResult = await authorize("orders:read");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: authResult.status });
  }

  await expireAndCleanupOrders();

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status")?.trim();
  const q = searchParams.get("q")?.trim();

  const statusFilter =
    statusParam && ORDER_STATUS_LIST.includes(statusParam as OrderStatus)
      ? (statusParam as OrderStatus)
      : undefined;

  const orders = await prisma.order.findMany({
    where: {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(q
        ? {
            OR: [
              { bookingNumber: { contains: q, mode: "insensitive" } },
              { customer: { name: { contains: q, mode: "insensitive" } } },
              { customer: { phone: { contains: q } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      customer: true,
      items: { include: { service: { select: { name: true } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      trackingEvents: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });

  return NextResponse.json({ orders });
}

export async function DELETE() {
  const authResult = await authorize("payments:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  await expireAndCleanupOrders();
  const result = await prisma.order.deleteMany({
    where: { status: "CANCELLED" },
  });

  if (result.count > 0) {
    await logActivity({
      userId: authResult.actor.id,
      action: "CANCELLED_ORDERS_PURGED",
      entityType: "Order",
      entityId: "bulk",
      metadata: { deletedCount: result.count },
    });
  }

  return NextResponse.json({ deletedCount: result.count });
}
