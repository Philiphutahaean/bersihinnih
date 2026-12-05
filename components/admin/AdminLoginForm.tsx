"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import { ArrowRight, LockKeyhole } from "lucide-react";

export default function AdminLoginForm({
  dashboardUrl,
}: {
  dashboardUrl: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo: dashboardUrl,
    });
    setLoading(false);
    if (result?.error) {
      setError("Email atau password tidak sesuai, atau akun belum aktif.");
    } else {
      window.location.href = dashboardUrl;
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <Image
          src="/brand/bersihinnih-logo.webp"
          alt="Bersihinnih"
          width={118}
          height={112}
          priority
        />
        <span className="admin-eyebrow">INTERNAL WORKSPACE</span>
        <h1>
          Welcome <em>back.</em>
        </h1>
        <p>Masuk untuk mengelola operasional Bersihinnih.</p>
        <form onSubmit={handleSubmit} className="admin-login-form">
          <label htmlFor="email">EMAIL</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label htmlFor="password">PASSWORD</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <p className="admin-form-error" role="alert">
              {error}
            </p>
          )}
          <button className="admin-primary-button" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
            <ArrowRight size={17} />
          </button>
        </form>
        <small>
          <LockKeyhole size={13} /> Area khusus Owner, Admin, dan Staff
        </small>
      </section>
    </main>
  );
}
