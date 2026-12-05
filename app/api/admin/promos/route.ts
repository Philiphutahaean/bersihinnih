import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { promoSchema } from "@/lib/validation";

function parseOptionalDate(raw?: string): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseOptionalInt(raw?: number | "" | null): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  return Number(raw);
}

export async function GET() {
  const authResult = await authorize("promos:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const promos = await prisma.promo.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ promos });
}

export async function POST(request: Request) {
  const authResult = await authorize("promos:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = promoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data promo tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const existing = await prisma.promo.findUnique({ where: { code: data.code } });
  if (existing) {
    return NextResponse.json(
      { error: `Kode promo "${data.code}" sudah dipakai.` },
      { status: 409 },
    );
  }

  const promo = await prisma.promo.create({
    data: {
      code: data.code,
      title: data.title,
      bannerText: data.bannerText,
      badgeLabel: data.badgeLabel,
      discountType: data.discountType,
      discountValue: data.discountValue,
      maxDiscount: parseOptionalInt(data.maxDiscount),
      minOrder: data.minOrder,
      maxUses: parseOptionalInt(data.maxUses),
      startsAt: parseOptionalDate(data.startsAt),
      endsAt: parseOptionalDate(data.endsAt),
      isActive: data.isActive,
      showInBanner: data.showInBanner,
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "PROMO_CREATED",
    entityType: "Promo",
    entityId: promo.id,
    metadata: {
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      showInBanner: promo.showInBanner,
    },
  });

  return NextResponse.json({ promo }, { status: 201 });
}
