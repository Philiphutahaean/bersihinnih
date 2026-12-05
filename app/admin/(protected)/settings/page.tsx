import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import SettingsManager from "@/components/admin/SettingsManager";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requirePagePermission("settings:manage");

  const [setting, users, logs] = await Promise.all([
    prisma.storeSetting.findUnique({ where: { id: "default" } }),
    prisma.user.findMany({
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { user: { select: { name: true, role: true } } },
    }),
  ]);

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">OWNER ONLY</span>
          <h1>Settings &amp; users</h1>
          <p>Kelola informasi toko, koordinat peta, akun internal tim, dan pantau audit log.</p>
        </div>
        <span className="admin-date-chip">Owner workspace</span>
      </div>
      <SettingsManager
        initialSetting={{
          storeName: setting?.storeName ?? "Bersihinnih",
          storeAddress: setting?.storeAddress ?? "",
          storeLat: setting?.storeLat !== null && setting?.storeLat !== undefined ? String(setting.storeLat) : "",
          storeLng: setting?.storeLng !== null && setting?.storeLng !== undefined ? String(setting.storeLng) : "",
          pickupFee: setting?.pickupFee ?? 0,
          whatsappNumber: setting?.whatsappNumber ?? "",
          instagramUrl: setting?.instagramUrl ?? "",
          operatingHours: setting?.operatingHours ?? "",
          qrisStaticPayload: setting?.qrisStaticPayload ?? "",
          qrisMerchantName: setting?.qrisMerchantName ?? "",
        }}
        initialUsers={users.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
        }))}
        initialLogs={logs.map((l) => ({
          id: l.id,
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId,
          actorName: l.user.name,
          actorRole: l.user.role,
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
