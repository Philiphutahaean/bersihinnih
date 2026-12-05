import { requirePagePermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import BlogManager from "@/components/admin/BlogManager";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  await requirePagePermission("blog:manage");

  const posts = await prisma.blogPost.findMany({
    orderBy: [{ updatedAt: "desc" }],
  });

  const rows = posts.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category,
    readLabel: p.readLabel,
    excerpt: p.excerpt,
    content: p.content,
    coverImage: p.coverImage,
    isPublished: p.isPublished,
    publishedAt: p.publishedAt?.toISOString() ?? null,
  }));

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANAGEMENT</span>
          <h1>Blog management</h1>
          <p>Tulis tips perawatan sepatu dan cerita tim untuk halaman Clean Journal.</p>
        </div>
        <span className="admin-date-chip">{rows.length} artikel</span>
      </div>
      <BlogManager initialPosts={rows} />
    </>
  );
}
