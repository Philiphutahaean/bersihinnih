import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { authorize } from "@/lib/authorization";
import { canManageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { updateUserSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("users:manage");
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

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data akun tidak valid." },
      { status: 400 },
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const data = parsed.data;
  if (data.role && !canManageRole(authResult.actor.role, data.role)) {
    return NextResponse.json({ error: "Tidak memiliki izin mengubah role." }, { status: 403 });
  }

  // Prevent locking out the last active OWNER
  const isRemovingOwnerPrivilege =
    target.role === "OWNER" &&
    (data.isActive === false || (data.role && data.role !== "OWNER"));

  if (isRemovingOwnerPrivilege) {
    const activeOwners = await prisma.user.count({
      where: { role: "OWNER", isActive: true },
    });
    if (activeOwners <= 1) {
      return NextResponse.json(
        { error: "Minimal harus ada 1 akun OWNER aktif di sistem." },
        { status: 400 },
      );
    }
  }

  const passwordHash =
    data.password && data.password.length >= 12
      ? await hash(data.password, 12)
      : undefined;

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(passwordHash ? { passwordHash } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "USER_UPDATED",
    entityType: "User",
    entityId: id,
    metadata: {
      email: updated.email,
      role: updated.role,
      isActive: updated.isActive,
      passwordReset: Boolean(passwordHash),
    },
  });

  return NextResponse.json({ user: updated });
}
