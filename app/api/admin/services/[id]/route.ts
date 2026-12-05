import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { serviceSchema, slugify } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("services:manage");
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

  const parsed = serviceSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data layanan tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.service.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Layanan tidak ditemukan." }, { status: 404 });
  }

  const data = parsed.data;
  const nextSlug = data.slug ? slugify(data.slug) : undefined;

  const updated = await prisma.service.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(nextSlug ? { slug: nextSlug } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.price !== undefined ? { price: data.price } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
      ...(data.features !== undefined ? { features: data.features } : {}),
      ...(data.tone !== undefined ? { tone: data.tone } : {}),
      ...(data.isPopular !== undefined ? { isPopular: data.isPopular } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "SERVICE_UPDATED",
    entityType: "Service",
    entityId: id,
    metadata: { name: updated.name, price: updated.price, isActive: updated.isActive },
  });

  return NextResponse.json({ service: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("services:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { id } = await context.params;
  const existing = await prisma.service.findUnique({
    where: { id },
    include: { _count: { select: { orderItems: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Layanan tidak ditemukan." }, { status: 404 });
  }

  if (existing._count.orderItems > 0) {
    await prisma.service.update({
      where: { id },
      data: { isActive: false },
    });
    await logActivity({
      userId: authResult.actor.id,
      action: "SERVICE_DEACTIVATED",
      entityType: "Service",
      entityId: id,
      metadata: { reason: "has_existing_orders", name: existing.name },
    });
    return NextResponse.json({
      softDeleted: true,
      message: "Layanan dinonaktifkan karena sudah dipakai pada riwayat pesanan.",
    });
  }

  await prisma.service.delete({ where: { id } });
  await logActivity({
    userId: authResult.actor.id,
    action: "SERVICE_DELETED",
    entityType: "Service",
    entityId: id,
    metadata: { name: existing.name },
  });

  return NextResponse.json({ deleted: true });
}
