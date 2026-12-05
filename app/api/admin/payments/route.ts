import { NextResponse } from "next/server";
import type { PaymentStatus } from "@prisma/client";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
  "EXPIRED",
  "REFUNDED",
];

export async function GET(request: Request) {
  const authResult = await authorize("payments:read");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status")?.trim();
  const status =
    statusParam && VALID_PAYMENT_STATUSES.includes(statusParam as PaymentStatus)
      ? (statusParam as PaymentStatus)
      : undefined;

  const payments = await prisma.payment.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      order: {
        select: {
          id: true,
          bookingNumber: true,
          status: true,
          customer: { select: { name: true, phone: true } },
        },
      },
    },
  });

  return NextResponse.json({ payments });
}
