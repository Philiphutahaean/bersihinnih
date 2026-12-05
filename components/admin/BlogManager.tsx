"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import AutoResizeTextarea from "@/components/admin/AutoResizeTextarea";

export interface BlogRow {
  id: string;
  title: string;
  slug: string;
  category: string;
  readLabel: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  isPublished: boolean;
  publishedAt: string | null;
}

export default function BlogManager({
  initialPosts,
}: {
  initialPosts: BlogRow[];
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("SHOE CARE");
  const [readLabel, setReadLabel] = useState("Tips perawatan");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  function startEdit(post: BlogRow) {
    setEditingId(post.id);
    setTitle(post.title);
    setCategory(post.category);
    setReadLabel(post.readLabel);
    setExcerpt(post.excerpt);
    setContent(post.content);
    setCoverImage(post.coverImage ?? "");
    setIsPublished(post.isPublished);
    setFeedback("");
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setCategory("SHOE CARE");
    setReadLabel("Tips perawatan");
    setExcerpt("");
    setContent("");
    setCoverImage("");
    setIsPublished(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback("");

    try {
      const url = editingId ? `/api/admin/blog/${editingId}` : "/api/admin/blog";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          readLabel,
          excerpt,
          content,
          coverImage,
          isPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Gagal menyimpan artikel.");
      } else {
        if (editingId) {
          setPosts((prev) =>
            prev.map((item) => (item.id === editingId ? data.post : item)),
          );
          setFeedback(`Artikel "${data.post.title}" diperbarui.`);
        } else {
          setPosts((prev) => [data.post, ...prev]);
          setFeedback(`Artikel "${data.post.title}" berhasil dibuat.`);
        }
        resetForm();
      }
    } catch {
      setFeedback("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverUpload(file: File | undefined) {
    if (!file) return;
    setUploadingCover(true);
    setFeedback("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) setFeedback(data.error ?? "Gagal mengunggah cover.");
      else setCoverImage(data.url);
    } catch {
      setFeedback("Gagal mengunggah gambar cover.");
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleDelete(post: BlogRow) {
    const res = await fetch(`/api/admin/blog/${post.id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
      setFeedback(`Artikel "${post.title}" dihapus.`);
    }
  }

  return (
    <div className="admin-two-col">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>{editingId ? "Edit Artikel" : "Tulis Artikel Baru"}</h2>
            <p>Artikel yang dipublikasikan otomatis muncul di halaman utama &amp; /blog.</p>
          </div>
          {editingId && (
            <button type="button" className="admin-btn-outline small" onClick={resetForm}>
              Batal edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="admin-form-grid">
          <label>
            JUDUL ARTIKEL
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <div className="admin-inline-2">
            <label>
              KATEGORI
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
            </label>
            <label>
              LABEL BACA
              <input
                value={readLabel}
                onChange={(e) => setReadLabel(e.target.value)}
                required
              />
            </label>
          </div>
          <label>
            COVER IMAGE (OPSIONAL)
            <div className="admin-cover-row">
              <input
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://images.unsplash.com/... atau upload gambar"
              />
              <label className="admin-btn-outline small admin-upload-btn">
                {uploadingCover ? "Mengunggah..." : "Upload"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => void handleCoverUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </label>
          <label>
            RINGKASAN (EXCERPT)
            <AutoResizeTextarea
              minHeight={76}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Ringkasan singkat artikel (1–2 kalimat)..."
              required
            />
          </label>
          <label>
            <span className="admin-label-row">
              <span>ISI ARTIKEL</span>
              <small>
                {content.trim()
                  ? `${content.trim().split(/\s+/).length} kata`
                  : "0 kata"}
              </small>
            </span>
            <AutoResizeTextarea
              minHeight={180}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis isi artikel di sini. Kotak akan memanjang otomatis mengikuti tulisan..."
              required
            />
          </label>
          <label className="admin-check-label">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Publikasikan langsung ke website
          </label>

          {feedback && <div className="admin-alert info">{feedback}</div>}

          <button type="submit" className="admin-btn-primary" disabled={saving}>
            {saving
              ? "Menyimpan..."
              : editingId
                ? "Simpan Artikel"
                : "Terbitkan / Simpan"}
          </button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Daftar Artikel ({posts.length})</h2>
            <p>Kelola draft maupun artikel yang sudah tayang.</p>
          </div>
        </div>
        <div className="admin-list-items">
          {posts.map((post) => (
            <div key={post.id} className="admin-list-card">
              <div>
                <small>{post.category}</small>
                <strong>{post.title}</strong>
                <p>{post.excerpt}</p>
                <div className="admin-meta-pills">
                  <span className={`admin-badge subtle ${post.isPublished ? "paid" : "unpaid"}`}>
                    {post.isPublished ? "Published" : "Draft"}
                  </span>
                  {post.isPublished && (
                    <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      className="admin-inline-link"
                    >
                      Buka artikel
                    </Link>
                  )}
                </div>
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="admin-btn-outline small"
                  onClick={() => startEdit(post)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="admin-btn-danger small"
                  onClick={() => void handleDelete(post)}
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
