import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import ServicesManager from "@/components/admin/ServicesManager";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  await requirePagePermission("services:manage");

  const services = await prisma.service.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANAGEMENT</span>
          <h1>Services</h1>
          <p>Atur katalog paket perawatan sepatu, harga, dan fitur yang tampil di halaman utama.</p>
        </div>
        <span className="admin-date-chip">{services.length} layanan</span>
      </div>
      <ServicesManager initialServices={services} />
    </>
  );
}
