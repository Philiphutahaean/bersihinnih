import { NextResponse } from "next/server";
import { authorize } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { blogPostSchema, slugify } from "@/lib/validation";

export async function GET() {
  const authResult = await authorize("blog:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  const posts = await prisma.blogPost.findMany({
    orderBy: [{ updatedAt: "desc" }],
  });

  return NextResponse.json({ posts });
}

export async function POST(request: Request) {
  const authResult = await authorize("blog:manage");
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsed = blogPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data artikel tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const slug = slugify(data.slug || data.title);
  if (!slug) {
    return NextResponse.json({ error: "Slug artikel tidak valid." }, { status: 400 });
  }

  const existing = await prisma.blogPost.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { error: "Slug artikel sudah digunakan." },
      { status: 409 },
    );
  }

  const post = await prisma.blogPost.create({
    data: {
      title: data.title,
      slug,
      category: data.category,
      readLabel: data.readLabel,
      excerpt: data.excerpt,
      content: data.content,
      coverImage: data.coverImage || null,
      isPublished: data.isPublished,
      publishedAt: data.isPublished ? new Date() : null,
    },
  });

  await logActivity({
    userId: authResult.actor.id,
    action: "BLOG_CREATED",
    entityType: "BlogPost",
    entityId: post.id,
    metadata: { title: post.title, isPublished: post.isPublished },
  });

  return NextResponse.json({ post }, { status: 201 });
}
