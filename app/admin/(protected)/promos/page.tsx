import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import PromosManager, { type PromoRow } from "@/components/admin/PromosManager";

export const dynamic = "force-dynamic";

export default async function AdminPromosPage() {
  await requirePagePermission("promos:manage");

  const promos = await prisma.promo.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  const rows: PromoRow[] = promos.map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
    bannerText: p.bannerText,
    badgeLabel: p.badgeLabel,
    discountType: p.discountType,
    discountValue: p.discountValue,
    maxDiscount: p.maxDiscount,
    minOrder: p.minOrder,
    maxUses: p.maxUses,
    usedCount: p.usedCount,
    startsAt: p.startsAt?.toISOString() ?? null,
    endsAt: p.endsAt?.toISOString() ?? null,
    isActive: p.isActive,
    showInBanner: p.showInBanner,
  }));

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MARKETING</span>
          <h1>Promos &amp; Header Banner</h1>
          <p>
            Kelola kode promo diskon dan atur pengumuman animasi di bagian atas
            header website pelanggan.
          </p>
        </div>
        <span className="admin-date-chip">{rows.length} promo</span>
      </div>
      <PromosManager initialPromos={rows} />
    </>
  );
}
