import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAdminRoutePrefix } from "@/lib/host";
import { prisma } from "@/lib/prisma";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const host = (await headers()).get("host");
  const prefix = getAdminRoutePrefix(host);
  const dashboardUrl = `${prefix}/dashboard`;

  const session = await auth();
  if (session?.user?.id && session.user.isActive !== false) {
    const activeUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isActive: true },
    });
    if (activeUser?.isActive) {
      redirect(dashboardUrl);
    }
  }

  return <AdminLoginForm dashboardUrl={dashboardUrl} />;
}
