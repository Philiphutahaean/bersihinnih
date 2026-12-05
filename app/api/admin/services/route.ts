import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { serviceSchema, slugify } from "@/lib/validation";

export async function GET() {
  const authResult = await authorize("services:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const services = await prisma.service.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { orderItems: true } } },
  });

  return NextResponse.json({ services });
}

export async function POST(request: Request) {
  const authResult = await authorize("services:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = serviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data layanan tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const slug = slugify(data.slug || data.name);
  if (!slug) {
    return NextResponse.json({ error: "Slug layanan tidak valid." }, { status: 400 });
  }

  const duplicate = await prisma.service.findUnique({ where: { slug } });
  if (duplicate) {
    return NextResponse.json(
      { error: "Layanan dengan slug yang sama sudah ada." },
      { status: 409 },
    );
  }

  const service = await prisma.service.create({
    data: {
      name: data.name,
      slug,
      description: data.description,
      price: data.price,
      imageUrl: data.imageUrl || null,
      features: data.features,
      tone: data.tone,
      isPopular: data.isPopular,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "SERVICE_CREATED",
    entityType: "Service",
    entityId: service.id,
    metadata: { name: service.name, price: service.price },
  });

  return NextResponse.json({ service }, { status: 201 });
}
