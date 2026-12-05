import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import {
  HANDOVER_LABELS,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";

function csvEscape(value: unknown): string {
  let str = String(value ?? "");
  // Prevent CSV formula injection in spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(";") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatWibDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export async function GET(request: Request) {
  const authResult = await authorize("reports:read");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");

  const [orders, paidPayments, items] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { name: true, phone: true } },
        items: { include: { service: { select: { name: true } } } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.payment.findMany({
      where: { status: "PAID" },
      select: { amount: true, method: true, paidAt: true, createdAt: true },
    }),
    prisma.orderItem.findMany({
      include: {
        service: { select: { name: true } },
        order: { select: { status: true } },
      },
    }),
  ]);

  if (format === "csv") {
    const headers = [
      "Booking Number",
      "Tanggal (WIB)",
      "Customer",
      "Telepon",
      "Layanan",
      "Status Order",
      "Penyerahan",
      "Metode Bayar",
      "Status Bayar",
      "Subtotal",
      "Pickup Fee",
      "Kode Promo",
      "Diskon",
      "Kode Unik",
      "Total Order",
      "Nominal Bayar",
    ];
    const rows = orders.map((o) => {
      const payment = o.payments[0];
      const payable = payment?.amount ?? o.total;
      const uniqueCode = Math.max(0, payable - o.total);
      const serviceSummary = o.items
        .map((i) => `${i.service.name} x${i.quantity}`)
        .join(" | ");
      return [
        o.bookingNumber,
        formatWibDate(o.createdAt),
        o.customer.name,
        `'${o.customer.phone}`,
        serviceSummary,
        ORDER_STATUS_META[o.status]?.label ?? o.status,
        HANDOVER_LABELS[o.handoverMethod] ?? o.handoverMethod,
        payment ? PAYMENT_METHOD_LABELS[payment.method] : "-",
        payment ? PAYMENT_STATUS_LABELS[payment.status] : "Belum Dibayar",
        o.subtotal,
        o.pickupFee,
        o.promoCode ?? "-",
        o.discount,
        uniqueCode,
        o.total,
        payable,
      ];
    });
    const csvBody = [headers, ...rows]
      .map((row) => row.map(csvEscape).join(";"))
      .join("\r\n");
    const csv = `sep=;\r\n${csvBody}`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bersihinnih-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const totalRevenue = paidPayments.reduce((sum, p) => sum + p.amount, 0);
  const monthRevenue = paidPayments
    .filter((p) => (p.paidAt ?? p.createdAt) >= startOfMonth)
    .reduce((sum, p) => sum + p.amount, 0);
  const todayRevenue = paidPayments
    .filter((p) => (p.paidAt ?? p.createdAt) >= startOfToday)
    .reduce((sum, p) => sum + p.amount, 0);

  const byStatus: Record<string, number> = {};
  const byHandover: Record<string, number> = { DROPOFF: 0, PICKUP: 0 };
  for (const order of orders) {
    byStatus[order.status] = (byStatus[order.status] ?? 0) + 1;
    byHandover[order.handoverMethod] =
      (byHandover[order.handoverMethod] ?? 0) + 1;
  }

  const byPaymentMethod: Record<string, { count: number; amount: number }> = {};
  for (const p of paidPayments) {
    const entry = byPaymentMethod[p.method] ?? { count: 0, amount: 0 };
    entry.count += 1;
    entry.amount += p.amount;
    byPaymentMethod[p.method] = entry;
  }

  const serviceMap = new Map<
    string,
    { name: string; pairs: number; revenue: number }
  >();
  for (const item of items) {
    if (item.order.status === "CANCELLED") continue;
    const prev = serviceMap.get(item.service.name) ?? {
      name: item.service.name,
      pairs: 0,
      revenue: 0,
    };
    prev.pairs += item.quantity;
    prev.revenue += item.unitPrice * item.quantity;
    serviceMap.set(item.service.name, prev);
  }

  return NextResponse.json({
    summary: {
      totalOrders: orders.length,
      totalRevenue,
      monthRevenue,
      todayRevenue,
      byStatus,
      byHandover,
      byPaymentMethod,
      topServices: Array.from(serviceMap.values()).sort(
        (a, b) => b.pairs - a.pairs,
      ),
    },
  });
}
