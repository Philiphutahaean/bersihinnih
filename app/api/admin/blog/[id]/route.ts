import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { blogPostSchema, slugify } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("blog:manage");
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

  const parsed = blogPostSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data artikel tidak valid." },
      { status: 400 },
    );
  }

  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  const data = parsed.data;
  const nextSlug = data.slug ? slugify(data.slug) : undefined;
  const nextPublished = data.isPublished ?? existing.isPublished;

  const updated = await prisma.blogPost.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(nextSlug ? { slug: nextSlug } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.readLabel !== undefined ? { readLabel: data.readLabel } : {}),
      ...(data.excerpt !== undefined ? { excerpt: data.excerpt } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.coverImage !== undefined ? { coverImage: data.coverImage || null } : {}),
      ...(data.isPublished !== undefined
        ? {
            isPublished: nextPublished,
            publishedAt:
              nextPublished && !existing.publishedAt
                ? new Date()
                : nextPublished
                  ? existing.publishedAt
                  : null,
          }
        : {}),
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "BLOG_UPDATED",
    entityType: "BlogPost",
    entityId: id,
    metadata: { title: updated.title, isPublished: updated.isPublished },
  });

  return NextResponse.json({ post: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await authorize("blog:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const { id } = await context.params;
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  await prisma.blogPost.delete({ where: { id } });
  await logActivity({
    userId: authResult.actor.id,
    action: "BLOG_DELETED",
    entityType: "BlogPost",
    entityId: id,
    metadata: { title: existing.title },
  });

  return NextResponse.json({ deleted: true });
}
