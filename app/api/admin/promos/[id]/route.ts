import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { updatePromoSchema } from "@/lib/validation";

function parseOptionalDate(raw?: string): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseOptionalInt(raw?: number | "" | null): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  return Number(raw);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("promos:manage");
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

  const parsed = updatePromoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data promo tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.promo.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Promo tidak ditemukan." }, { status: 404 });
  }

  const data = parsed.data;
  if (data.code && data.code !== existing.code) {
    const conflict = await prisma.promo.findUnique({ where: { code: data.code } });
    if (conflict) {
      return NextResponse.json(
        { error: `Kode promo "${data.code}" sudah dipakai.` },
        { status: 409 },
      );
    }
  }

  const updated = await prisma.promo.update({
    where: { id },
    data: {
      ...(data.code !== undefined ? { code: data.code } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.bannerText !== undefined ? { bannerText: data.bannerText } : {}),
      ...(data.badgeLabel !== undefined ? { badgeLabel: data.badgeLabel } : {}),
      ...(data.discountType !== undefined ? { discountType: data.discountType } : {}),
      ...(data.discountValue !== undefined ? { discountValue: data.discountValue } : {}),
      ...(data.maxDiscount !== undefined
        ? { maxDiscount: parseOptionalInt(data.maxDiscount) }
        : {}),
      ...(data.minOrder !== undefined ? { minOrder: data.minOrder } : {}),
      ...(data.maxUses !== undefined
        ? { maxUses: parseOptionalInt(data.maxUses) }
        : {}),
      ...(data.startsAt !== undefined
        ? { startsAt: parseOptionalDate(data.startsAt) }
        : {}),
      ...(data.endsAt !== undefined
        ? { endsAt: parseOptionalDate(data.endsAt) }
        : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.showInBanner !== undefined
        ? { showInBanner: data.showInBanner }
        : {}),
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "PROMO_UPDATED",
    entityType: "Promo",
    entityId: id,
    metadata: {
      code: updated.code,
      isActive: updated.isActive,
      showInBanner: updated.showInBanner,
    },
  });

  return NextResponse.json({ promo: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("promos:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { id } = await context.params;
  const existing = await prisma.promo.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Promo tidak ditemukan." }, { status: 404 });
  }

  await prisma.promo.delete({ where: { id } });
  await logActivity({
    userId: authResult.actor.id,
    action: "PROMO_DELETED",
    entityType: "Promo",
    entityId: id,
    metadata: { code: existing.code },
  });

  return NextResponse.json({ deleted: true });
}
