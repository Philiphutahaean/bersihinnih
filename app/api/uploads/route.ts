import { NextResponse } from "next/server";
import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { put } from "@vercel/blob";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function detectImageType(
  buffer: Buffer,
): { ext: "jpg" | "png" | "webp"; contentType: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: "png", contentType: "image/png" };
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`upload:${ip}`, {
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak upload. Coba lagi beberapa menit lagi." },
      { status: 429 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Form upload tidak valid." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File gambar wajib disertakan." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar maksimal 5 MB." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, atau WebP yang valid." },
      { status: 400 },
    );
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${detected.ext}`;

  // Detect Vercel Blob via OIDC (BLOB_STORE_ID / VERCEL=1) or legacy read-write token
  const blobToken =
    process.env.BLOB_READ_WRITE_TOKEN ||
    Object.entries(process.env).find(
      ([key, val]) =>
        key.endsWith("_READ_WRITE_TOKEN") &&
        typeof val === "string" &&
        val.startsWith("vercel_blob_rw_"),
    )?.[1];

  const useVercelBlob = Boolean(
    blobToken || process.env.BLOB_STORE_ID || process.env.VERCEL === "1",
  );

  if (useVercelBlob) {
    try {
      const blob = await put(`uploads/${filename}`, buffer, {
        access: "public",
        contentType: detected.contentType,
        ...(blobToken ? { token: blobToken } : {}),
      });
      return NextResponse.json({ url: blob.url }, { status: 201 });
    } catch (error) {
      console.error("Vercel Blob upload error:", error);
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? `Gagal mengunggah gambar: ${error.message}`
              : "Gagal mengunggah gambar ke Vercel Blob. Coba lagi.",
        },
        { status: 500 },
      );
    }
  }

  // Fallback to local filesystem in local development
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  await writeFile(path.join(uploadsDir, filename), buffer);

  return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 });
}
