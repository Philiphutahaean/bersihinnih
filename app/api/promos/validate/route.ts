import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluatePromo, normalizePromoCode } from "@/lib/promo";
import { validatePromoSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`promo-validate:${ip}`, {
    limit: 40,
    windowMs: 5 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan cek promo. Coba sebentar lagi." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = validatePromoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Kode promo tidak valid." },
      { status: 400 },
    );
  }

  const code = normalizePromoCode(parsed.data.code);
  const [promo, service] = await Promise.all([
    prisma.promo.findUnique({ where: { code } }),
    prisma.service.findFirst({
      where: {
        isActive: true,
        OR: [
          { id: parsed.data.serviceId },
          { slug: parsed.data.serviceId },
          { name: parsed.data.serviceId },
        ],
      },
    }),
  ]);

  if (!service) {
    return NextResponse.json(
      { error: "Layanan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (!promo) {
    return NextResponse.json(
      { error: `Kode promo "${code}" tidak ditemukan.` },
      { status: 404 },
    );
  }

  const subtotal = service.price * parsed.data.quantity;
  const evaluation = evaluatePromo(promo, subtotal);

  if (!evaluation.valid) {
    return NextResponse.json({ error: evaluation.reason }, { status: 400 });
  }

  return NextResponse.json({
    promo: {
      id: promo.id,
      code: promo.code,
      title: promo.title,
      discount: evaluation.discount,
      benefitLabel: evaluation.benefitLabel,
    },
  });
}
