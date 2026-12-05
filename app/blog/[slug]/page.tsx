import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, isPublished: true },
  });

  if (!post) notFound();

  const paragraphs = post.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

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

      <article className="section-cream section-pad">
        <div className="blog-article-container">
          <Link href="/blog" className="text-link blog-back-link">
            <ArrowLeft size={16} /> Semua artikel
          </Link>
          <div className="blog-meta">
            <span>{post.category}</span>
            <span>{post.readLabel}</span>
          </div>
          <h1 className="blog-article-title">{post.title}</h1>
          <p className="blog-article-excerpt">{post.excerpt}</p>

          {post.coverImage && (
            <div className="blog-article-cover">
              <Image
                src={post.coverImage}
                alt={post.title}
                fill
                sizes="(max-width: 900px) 95vw, 820px"
                priority
              />
            </div>
          )}

          <div className="blog-article-body">
            {paragraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <div className="mission-card blog-article-cta">
            <span>SIAP BIKIN SEPATUMU FRESH LAGI?</span>
            <strong>
              Serahkan perawatan sepatumu ke tim Bersihinnih — praktis, aman,
              dan ramah di kantong.
            </strong>
            <div style={{ marginTop: 16 }}>
              <Link href="/#services" className="button button-green">
                Lihat Layanan &amp; Booking <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </article>
    </main>
  );
}
