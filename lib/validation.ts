import { z } from "zod";
import crypto from "crypto";

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "").trim();
  if (digits.startsWith("+62")) return "0" + digits.slice(3);
  if (digits.startsWith("62")) return "0" + digits.slice(2);
  return digits.replace(/\+/g, "");
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 6) return "****";
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(amount)));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function generateBookingNumber(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `BNH-${year}${month}-${suffix}`;
}

export function calculateOrderTotals(params: {
  unitPrice: number;
  quantity: number;
  handoverMethod: "DROPOFF" | "PICKUP";
  storePickupFee: number;
  discount?: number;
}) {
  const subtotal = Math.max(0, params.unitPrice * params.quantity);
  const pickupFee =
    params.handoverMethod === "PICKUP" ? Math.max(0, params.storePickupFee) : 0;
  const discount = Math.max(0, params.discount ?? 0);
  const total = Math.max(0, subtotal + pickupFee - discount);
  return { subtotal, pickupFee, discount, total };
}

export const createBookingSchema = z
  .object({
    customerName: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
    customerPhone: z
      .string()
      .trim()
      .min(9, "Nomor WhatsApp/HP tidak valid")
      .max(25),
    customerEmail: z
      .string()
      .trim()
      .email("Format email tidak valid")
      .optional()
      .or(z.literal("")),
    serviceId: z.string().trim().min(1, "Layanan wajib dipilih"),
    shoeType: z.string().trim().min(2, "Jenis sepatu wajib diisi").max(80),
    shoeBrand: z.string().trim().max(80).optional().or(z.literal("")),
    quantity: z.coerce.number().int().min(1).max(20).default(1),
    handoverMethod: z.enum(["DROPOFF", "PICKUP"]),
    pickupAddress: z.string().trim().max(500).optional().or(z.literal("")),
    paymentMethod: z.enum(["QRIS", "BANK_TRANSFER", "CASH"]).default("QRIS"),
    scheduledAt: z.string().trim().optional().or(z.literal("")),
    photoUrl: z
      .string()
      .trim()
      .refine(
        (v) => !v || v.startsWith("/uploads/") || v.startsWith("https://"),
        "URL foto tidak valid",
      )
      .optional()
      .or(z.literal("")),
    careNotes: z.string().trim().max(500).optional().or(z.literal("")),
    customerNote: z.string().trim().max(500).optional().or(z.literal("")),
    promoCode: z.string().trim().max(40).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (
      data.handoverMethod === "PICKUP" &&
      (!data.pickupAddress || data.pickupAddress.trim().length < 8)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pickupAddress"],
        message: "Alamat penjemputan wajib diisi lengkap minimal 8 karakter.",
      });
    }
    const normalized = normalizePhone(data.customerPhone);
    if (!/^0\d{8,14}$/.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerPhone"],
        message: "Gunakan nomor HP Indonesia yang valid (contoh: 0812xxxx).",
      });
    }
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "PAID",
    "RECEIVED",
    "QUEUED",
    "CLEANING",
    "QUALITY_CHECK",
    "READY",
    "COMPLETED",
    "CANCELLED",
  ]),
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const manualPaymentUpdateSchema = z.object({
  status: z.enum(["UNPAID", "PENDING", "PAID", "FAILED", "EXPIRED", "REFUNDED"]),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Nama layanan wajib diisi").max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5, "Deskripsi minimal 5 karakter").max(600),
  price: z.coerce.number().int().min(1000, "Harga minimal Rp1.000").max(10000000),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.startsWith("/") || v.startsWith("https://"),
      "URL gambar harus diawali / atau https://",
    )
    .optional()
    .or(z.literal("")),
  features: z.array(z.string().trim().min(1).max(140)).max(8).default([]),
  tone: z.enum(["mint", "yellow", "coral"]).default("mint"),
  isPopular: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const blogPostSchema = z.object({
  title: z.string().trim().min(4, "Judul minimal 4 karakter").max(180),
  slug: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().min(2).max(40).default("SHOE CARE"),
  readLabel: z.string().trim().min(2).max(40).default("Tips perawatan"),
  excerpt: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(400),
  content: z.string().trim().min(20, "Konten artikel minimal 20 karakter"),
  coverImage: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.startsWith("/") || v.startsWith("https://"),
      "URL cover tidak valid",
    )
    .optional()
    .or(z.literal("")),
  isPublished: z.boolean().default(false),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Email tidak valid").transform((v) => v.toLowerCase()),
  password: z.string().min(12, "Password minimal 12 karakter").max(128),
  role: z.enum(["OWNER", "ADMIN", "STAFF"]),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["OWNER", "ADMIN", "STAFF"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(12, "Password minimal 12 karakter").max(128).optional().or(z.literal("")),
});

export const storeSettingSchema = z.object({
  storeName: z.string().trim().min(2).max(100),
  storeAddress: z.string().trim().max(400).optional().or(z.literal("")),
  storeLat: z.union([z.coerce.number().min(-90).max(90), z.literal(""), z.null()]).optional(),
  storeLng: z.union([z.coerce.number().min(-180).max(180), z.literal(""), z.null()]).optional(),
  pickupFee: z.coerce.number().int().min(0).max(500000).default(0),
  whatsappNumber: z.string().trim().max(30).optional().or(z.literal("")),
  instagramUrl: z
    .string()
    .trim()
    .refine((v) => !v || v.startsWith("https://"), "URL Instagram harus https://")
    .optional()
    .or(z.literal("")),
  operatingHours: z.string().trim().max(120).optional().or(z.literal("")),
  qrisStaticPayload: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const submitPaymentProofSchema = z.object({
  bookingNumber: z.string().trim().min(6).max(40),
  proofUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith("/uploads/") || v.startsWith("https://"),
      "URL bukti pembayaran tidak valid",
    ),
});

export const validatePromoSchema = z.object({
  code: z.string().trim().min(2, "Masukkan kode promo").max(40),
  serviceId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

const promoBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Kode promo minimal 3 karakter")
    .max(30, "Kode promo maksimal 30 karakter")
    .regex(/^[A-Za-z0-9_-]+$/, "Kode promo hanya boleh huruf, angka, - atau _")
    .transform((v) => v.toUpperCase()),
  title: z.string().trim().min(3, "Judul promo wajib diisi").max(120),
  bannerText: z
    .string()
    .trim()
    .min(8, "Teks pengumuman banner minimal 8 karakter")
    .max(220),
  badgeLabel: z.string().trim().min(2).max(28).default("PROMO AKTIF"),
  discountType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  discountValue: z.coerce.number().int().min(1, "Nilai diskon harus > 0"),
  maxDiscount: z
    .union([z.coerce.number().int().min(1000), z.literal(""), z.null()])
    .optional(),
  minOrder: z.coerce.number().int().min(0).default(0),
  maxUses: z
    .union([z.coerce.number().int().min(1), z.literal(""), z.null()])
    .optional(),
  startsAt: z.string().trim().optional().or(z.literal("")),
  endsAt: z.string().trim().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  showInBanner: z.boolean().default(true),
});

function refinePromoDiscount(
  data: { discountType?: "PERCENT" | "FIXED"; discountValue?: number },
  ctx: z.RefinementCtx,
) {
  if (
    data.discountType === "PERCENT" &&
    data.discountValue !== undefined &&
    data.discountValue > 100
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["discountValue"],
      message: "Diskon persen maksimal 100%.",
    });
  }
  if (
    data.discountType === "FIXED" &&
    data.discountValue !== undefined &&
    data.discountValue < 1000
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["discountValue"],
      message: "Diskon nominal minimal Rp1.000.",
    });
  }
}

export const promoSchema = promoBaseSchema.superRefine(refinePromoDiscount);
export const updatePromoSchema = promoBaseSchema
  .partial()
  .superRefine(refinePromoDiscount);
