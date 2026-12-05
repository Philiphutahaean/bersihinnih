import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  calculateOrderTotals,
  createBookingSchema,
  formatRupiah,
  generateBookingNumber,
  normalizePhone,
} from "@/lib/validation";
import { createDynamicQris, isMidtransConfigured } from "@/lib/payment-gateway";
import { sendOrderNotification } from "@/lib/notifications";
import { evaluatePromo, normalizePromoCode } from "@/lib/promo";
import { generateDynamicQrisDataUrl, pickUniqueCode } from "@/lib/qris";
import {
  computePaymentExpiresAt,
  expireAndCleanupOrders,
} from "@/lib/order-expiry";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`booking:${ip}`, {
    limit: 15,
    windowMs: 10 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan booking. Coba lagi beberapa menit lagi." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Data booking tidak lengkap.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      OR: [{ id: data.serviceId }, { slug: data.serviceId }, { name: data.serviceId }],
    },
  });

  if (!service) {
    return NextResponse.json(
      { error: "Layanan yang dipilih tidak ditemukan atau sedang nonaktif." },
      { status: 404 },
    );
  }

  const setting = await prisma.storeSetting.findUnique({
    where: { id: "default" },
  });

  const requestedPromoCode = data.promoCode
    ? normalizePromoCode(data.promoCode)
    : "";

  const baseSubtotal = service.price * data.quantity;
  let appliedPromo: { id: string; code: string; discount: number } | null = null;

  if (requestedPromoCode) {
    const promo = await prisma.promo.findUnique({
      where: { code: requestedPromoCode },
    });
    if (!promo) {
      return NextResponse.json(
        { error: `Kode promo "${requestedPromoCode}" tidak ditemukan.` },
        { status: 400 },
      );
    }
    const evalResult = evaluatePromo(promo, baseSubtotal);
    if (!evalResult.valid) {
      return NextResponse.json({ error: evalResult.reason }, { status: 400 });
    }
    appliedPromo = {
      id: promo.id,
      code: promo.code,
      discount: evalResult.discount,
    };
  }

  const totals = calculateOrderTotals({
    unitPrice: service.price,
    quantity: data.quantity,
    handoverMethod: data.handoverMethod,
    storePickupFee: setting?.pickupFee ?? 0,
    discount: appliedPromo?.discount ?? 0,
  });

  const phone = normalizePhone(data.customerPhone);
  const scheduledDate = data.scheduledAt ? new Date(data.scheduledAt) : null;
  const validScheduledAt =
    scheduledDate && !Number.isNaN(scheduledDate.getTime()) ? scheduledDate : null;

  // Clean up any expired unpaid bookings first so unique codes & promo quotas are freed
  await expireAndCleanupOrders();

  const bookingNumber = generateBookingNumber();
  const paymentExpiresAt = computePaymentExpiresAt(data.paymentMethod);

  // Assign collision-free 3-digit unique code (+Rp1..299) for Merchant QRIS & Bank Transfer
  const needsUniqueCode =
    totals.total > 0 &&
    (data.paymentMethod === "BANK_TRANSFER" ||
      (data.paymentMethod === "QRIS" &&
        !isMidtransConfigured() &&
        Boolean(setting?.qrisStaticPayload)));

  let uniqueCode = 0;
  if (needsUniqueCode) {
    const recentSince = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const activePayments = await prisma.payment.findMany({
      where: {
        status: { in: ["UNPAID", "PENDING"] },
        createdAt: { gte: recentSince },
      },
      select: { amount: true },
    });
    const activeSet = new Set(activePayments.map((p) => p.amount));
    uniqueCode = pickUniqueCode(totals.total, activeSet, 1, 299);
  }
  const payableAmount = totals.total + uniqueCode;

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      if (appliedPromo) {
        const latestPromo = await tx.promo.findUnique({
          where: { id: appliedPromo.id },
        });
        if (!latestPromo) {
          throw new Error("PROMO_UNAVAILABLE");
        }
        const recheck = evaluatePromo(latestPromo, baseSubtotal);
        if (!recheck.valid) {
          throw new Error(`PROMO_REJECTED:${recheck.reason}`);
        }
        await tx.promo.update({
          where: { id: latestPromo.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const customer = await tx.customer.upsert({
        where: { phone },
        update: {
          name: data.customerName,
          ...(data.customerEmail ? { email: data.customerEmail } : {}),
        },
        create: {
          name: data.customerName,
          phone,
          email: data.customerEmail || null,
        },
      });

      const order = await tx.order.create({
        data: {
          bookingNumber,
          customerId: customer.id,
          status: "PENDING_PAYMENT",
          handoverMethod: data.handoverMethod,
          pickupAddress:
            data.handoverMethod === "PICKUP" ? data.pickupAddress || null : null,
          scheduledAt: validScheduledAt,
          subtotal: totals.subtotal,
          pickupFee: totals.pickupFee,
          discount: totals.discount,
          total: totals.total,
          promoId: appliedPromo?.id ?? null,
          promoCode: appliedPromo?.code ?? null,
          customerNote: data.customerNote || null,
          items: {
            create: {
              serviceId: service.id,
              shoeType: data.shoeType,
              shoeBrand: data.shoeBrand || null,
              quantity: data.quantity,
              photoUrl: data.photoUrl || null,
              careNotes: data.careNotes || null,
              unitPrice: service.price,
            },
          },
          payments: {
            create: {
              method: data.paymentMethod,
              status: "UNPAID",
              amount: payableAmount,
              expiresAt: paymentExpiresAt,
              ...(uniqueCode > 0 ? { rawPayload: { uniqueCode } } : {}),
            },
          },
          trackingEvents: {
            create: {
              status: "PENDING_PAYMENT",
              title: "Booking diterima",
              description: appliedPromo
                ? `Pesanan ${service.name} (${data.quantity} pasang) dengan promo ${appliedPromo.code} telah dicatat dan menunggu pembayaran.`
                : `Pesanan ${service.name} (${data.quantity} pasang) telah dicatat dan menunggu pembayaran.`,
            },
          },
        },
        include: {
          customer: true,
          items: { include: { service: true } },
          payments: { orderBy: { createdAt: "desc" } },
        },
      });

      return order;
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.startsWith("PROMO_REJECTED:")) {
      return NextResponse.json(
        { error: msg.replace("PROMO_REJECTED:", "") },
        { status: 400 },
      );
    }
    if (msg === "PROMO_UNAVAILABLE") {
      return NextResponse.json(
        { error: "Kode promo sudah tidak tersedia." },
        { status: 400 },
      );
    }
    throw err;
  }

  let latestPayment = created.payments[0];
  let gatewayConfigured = false;
  let gatewayNote: string | null = null;
  let qrisMerchantName: string | null = null;

  if (data.paymentMethod === "QRIS" && latestPayment) {
    const qrisResult = await createDynamicQris({
      orderId: created.id,
      bookingNumber: created.bookingNumber,
      amount: created.total,
      customerName: created.customer.name,
      customerPhone: created.customer.phone,
      customerEmail: created.customer.email,
    });

    gatewayConfigured = qrisResult.configured;

    if (qrisResult.configured && !qrisResult.error && qrisResult.providerReference) {
      latestPayment = await prisma.payment.update({
        where: { id: latestPayment.id },
        data: {
          status: "PENDING",
          provider: qrisResult.provider,
          providerReference: qrisResult.providerReference,
          qrCodeUrl: qrisResult.qrCodeUrl ?? null,
          paymentUrl: qrisResult.paymentUrl ?? null,
          expiresAt: qrisResult.expiresAt ?? null,
          rawPayload: (qrisResult.rawPayload ?? undefined) as
            | Prisma.InputJsonValue
            | undefined,
        },
      });
    } else if (!qrisResult.configured && setting?.qrisStaticPayload) {
      // Dynamic EMVCo QRIS generated from merchant static QRIS (e.g. GoPay Merchant)
      try {
        const dynamicQris = await generateDynamicQrisDataUrl(
          setting.qrisStaticPayload,
          payableAmount,
        );
        qrisMerchantName = dynamicQris.merchantName ?? setting.qrisMerchantName;
        latestPayment = await prisma.payment.update({
          where: { id: latestPayment.id },
          data: {
            provider: "merchant_qris",
            qrCodeUrl: dynamicQris.dataUrl,
          },
        });
        gatewayNote =
          uniqueCode > 0
            ? `Scan QRIS di atas dengan GoPay / m-banking — nominal Rp${formatRupiah(payableAmount)} (termasuk kode unik +Rp${uniqueCode}) sudah otomatis terisi. Setelah transfer, unggah bukti bayar agar admin segera memverifikasi.`
            : "Scan QRIS di atas dengan GoPay / m-banking — nominal sudah otomatis terisi. Setelah bayar, unggah bukti transfer agar admin segera mengonfirmasi pesananmu.";
      } catch {
        gatewayNote =
          "QRIS merchant sedang gagal diproses. Silakan konfirmasi pembayaran langsung ke admin dengan nomor booking kamu.";
      }
    } else if (!qrisResult.configured) {
      gatewayNote =
        "QRIS belum diatur oleh admin. Owner dapat mengunggah QRIS GoPay Merchant di menu Admin > Settings.";
    } else if (qrisResult.error) {
      gatewayNote = `Gateway QRIS sedang bermasalah: ${qrisResult.error}`;
    }
  }

  void sendOrderNotification({
    phone: created.customer.phone,
    bookingNumber: created.bookingNumber,
    message: `Halo ${created.customer.name}, booking Bersihinnih kamu berhasil dibuat dengan nomor ${created.bookingNumber}. Total: Rp${formatRupiah(created.total)}.`,
  });

  return NextResponse.json(
    {
      booking: {
        id: created.id,
        bookingNumber: created.bookingNumber,
        status: created.status,
        handoverMethod: created.handoverMethod,
        subtotal: created.subtotal,
        pickupFee: created.pickupFee,
        discount: created.discount,
        promoCode: created.promoCode,
        uniqueCode,
        total: created.total,
        payableAmount,
        serviceName: service.name,
        quantity: data.quantity,
        payment: latestPayment
          ? {
              id: latestPayment.id,
              method: latestPayment.method,
              status: latestPayment.status,
              amount: latestPayment.amount,
              provider: latestPayment.provider,
              qrCodeUrl: latestPayment.qrCodeUrl,
              paymentUrl: latestPayment.paymentUrl,
              proofUrl: latestPayment.proofUrl,
              expiresAt: latestPayment.expiresAt,
              merchantName: qrisMerchantName,
            }
          : null,
        gatewayConfigured,
        gatewayNote,
      },
    },
    { status: 201 },
  );
}
