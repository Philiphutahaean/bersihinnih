import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BlogIndexPage() {
  const posts = await prisma.blogPost.findMany({
    where: { isPublished: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return (
    <main className="blog-page-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Bersihinnih home">
          <span className="brand-mark">
            <Image
              src="/brand/bersihinnih-mark.webp"
              alt=""
              fill
              sizes="42px"
            />
          </span>
          <span>
            bersihinnih<span className="brand-dot">.</span>
          </span>
        </Link>
        <Link className="header-cta" href="/#services">
          Book a Cleaning <ArrowUpRight size={16} />
        </Link>
      </header>

      <section className="section-cream section-pad">
        <div className="blog-page-container">
          <Link href="/" className="text-link blog-back-link">
            <ArrowLeft size={16} /> Kembali ke beranda
          </Link>
          <span className="eyebrow">THE CLEAN JOURNAL</span>
          <h1 className="blog-page-title">
            Tips, stories &amp; <em>fresh insights.</em>
          </h1>
          <p className="blog-page-subtitle">
            Panduan merawat sepatu harian, mengenali material, hingga cerita di
            balik proses pengerjaan tim Bersihinnih.
          </p>

          {posts.length === 0 ? (
            <div className="admin-panel admin-empty-state">
              <strong>Belum ada artikel yang dipublikasikan</strong>
              <p>Artikel baru dari tim Bersihinnih akan tampil di sini.</p>
            </div>
          ) : (
            <div className="blog-grid blog-page-grid">
              {posts.map((post) => (
                <article className="blog-card" key={post.id}>
                  <div className="blog-image">
                    <Image
                      src={
                        post.coverImage ||
                        "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=85"
                      }
                      alt={post.title}
                      fill
                      sizes="(max-width: 800px) 90vw, 30vw"
                    />
                  </div>
                  <div className="blog-meta">
                    <span>{post.category}</span>
                    <span>{post.readLabel}</span>
                  </div>
                  <h3>{post.title}</h3>
                  <p className="blog-excerpt">{post.excerpt}</p>
                  <Link href={`/blog/${post.slug}`}>
                    Read article <ArrowUpRight size={16} />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
