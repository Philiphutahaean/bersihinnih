import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { expireAndCleanupOrders } from "@/lib/order-expiry";
import { maskPhone } from "@/lib/validation";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`tracking:${ip}`, {
    limit: 40,
    windowMs: 5 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak pencarian tracking. Coba lagi sebentar lagi." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const code = (searchParams.get("code") ?? "").trim().toUpperCase();

  if (!code || code.length < 6 || code.length > 40) {
    return NextResponse.json(
      { error: "Masukkan nomor booking yang valid (contoh: BNH-202612-XXXXXX)." },
      { status: 400 },
    );
  }

  await expireAndCleanupOrders();

  const order = await prisma.order.findFirst({
    where: {
      bookingNumber: { equals: code, mode: "insensitive" },
    },
    include: {
      customer: { select: { name: true, phone: true } },
      items: {
        include: { service: { select: { name: true } } },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          method: true,
          status: true,
          amount: true,
          provider: true,
          paidAt: true,
          expiresAt: true,
          qrCodeUrl: true,
          paymentUrl: true,
          proofUrl: true,
        },
      },
      trackingEvents: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: `Nomor booking "${code}" tidak ditemukan. Periksa kembali nomor pesanan kamu.` },
      { status: 404 },
    );
  }

  return NextResponse.json({
    order: {
      bookingNumber: order.bookingNumber,
      status: order.status,
      handoverMethod: order.handoverMethod,
      subtotal: order.subtotal,
      pickupFee: order.pickupFee,
      total: order.total,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      customer: {
        name: order.customer.name,
        phoneMasked: maskPhone(order.customer.phone),
      },
      items: order.items.map((item) => ({
        id: item.id,
        serviceName: item.service.name,
        shoeType: item.shoeType,
        shoeBrand: item.shoeBrand,
        quantity: item.quantity,
      })),
      payment: order.payments[0] ?? null,
      trackingEvents: order.trackingEvents.map((ev) => ({
        id: ev.id,
        status: ev.status,
        title: ev.title,
        description: ev.description,
        createdAt: ev.createdAt,
      })),
    },
  });
}
