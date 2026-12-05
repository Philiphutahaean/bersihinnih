import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { inspectQrisPayload } from "@/lib/qris";
import { storeSettingSchema } from "@/lib/validation";

export async function GET() {
  const authResult = await authorize("settings:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const [setting, activityLogs] = await Promise.all([
    prisma.storeSetting.findUnique({ where: { id: "default" } }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true, role: true } } },
    }),
  ]);

  return NextResponse.json({ setting, activityLogs });
}

export async function PATCH(request: Request) {
  const authResult = await authorize("settings:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = storeSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Pengaturan tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const lat =
    data.storeLat === "" || data.storeLat === undefined || data.storeLat === null
      ? null
      : Number(data.storeLat);
  const lng =
    data.storeLng === "" || data.storeLng === undefined || data.storeLng === null
      ? null
      : Number(data.storeLng);

  let qrisStaticPayload: string | null = null;
  let qrisMerchantName: string | null = null;
  if (data.qrisStaticPayload) {
    const inspection = inspectQrisPayload(data.qrisStaticPayload);
    if (!inspection.valid) {
      return NextResponse.json(
        { error: inspection.error ?? "Kode QRIS statis tidak valid." },
        { status: 400 },
      );
    }
    qrisStaticPayload = data.qrisStaticPayload.trim();
    qrisMerchantName = inspection.merchantName;
  }

  const setting = await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {
      storeName: data.storeName,
      storeAddress: data.storeAddress || null,
      storeLat: lat,
      storeLng: lng,
      pickupFee: data.pickupFee,
      whatsappNumber: data.whatsappNumber || null,
      instagramUrl: data.instagramUrl || null,
      operatingHours: data.operatingHours || null,
      ...(data.qrisStaticPayload !== undefined
        ? { qrisStaticPayload, qrisMerchantName }
        : {}),
    },
    create: {
      id: "default",
      storeName: data.storeName,
      storeAddress: data.storeAddress || null,
      storeLat: lat,
      storeLng: lng,
      pickupFee: data.pickupFee,
      whatsappNumber: data.whatsappNumber || null,
      instagramUrl: data.instagramUrl || null,
      operatingHours: data.operatingHours || null,
      qrisStaticPayload,
      qrisMerchantName,
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "STORE_SETTINGS_UPDATED",
    entityType: "StoreSetting",
    entityId: "default",
    metadata: {
      storeName: setting.storeName,
      pickupFee: setting.pickupFee,
      hasCoords: setting.storeLat !== null && setting.storeLng !== null,
    },
  });

  return NextResponse.json({ setting });
}
