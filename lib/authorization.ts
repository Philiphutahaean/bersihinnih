import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAdminRoutePrefix } from "@/lib/host";
import {
  hasPermission,
  type Permission,
  type UserRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedActor {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

async function resolveLiveActor(): Promise<AuthenticatedActor | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.isActive === false) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  if (!dbUser || !dbUser.isActive) return null;

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
  };
}

/** Use this in every protected Route Handler or Server Action. */
export async function authorize(permission: Permission) {
  const actor = await resolveLiveActor();
  if (!actor) return { ok: false as const, status: 401 as const };
  if (!hasPermission(actor.role, permission)) {
    return { ok: false as const, status: 403 as const };
  }
  return { ok: true as const, actor };
}

/** Use this at the top of every protected Admin Server Component page. */
export async function requirePagePermission(permission: Permission) {
  const host = (await headers()).get("host");
  const prefix = getAdminRoutePrefix(host);
  const actor = await resolveLiveActor();
  if (!actor) {
    redirect(`${prefix}/login`);
  }
  if (!hasPermission(actor.role, permission)) {
    redirect(`${prefix}/dashboard?denied=1`);
  }
  return { actor, prefix };
}
