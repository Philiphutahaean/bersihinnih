import type { HandoverMethod, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; step: number }
> = {
  PENDING_PAYMENT: {
    label: "Menunggu Pembayaran",
    description: "Booking diterima dan menunggu konfirmasi pembayaran.",
    step: 1,
  },
  PAID: {
    label: "Pembayaran Terkonfirmasi",
    description: "Pembayaran berhasil diverifikasi oleh sistem.",
    step: 2,
  },
  RECEIVED: {
    label: "Sepatu Diterima",
    description: "Sepatu sudah masuk ke workshop Bersihinnih.",
    step: 3,
  },
  QUEUED: {
    label: "Dalam Antrean",
    description: "Sepatu sedang menunggu giliran pengerjaan.",
    step: 4,
  },
  CLEANING: {
    label: "Sedang Dibersihkan",
    description: "Tim kami sedang membersihkan sepatu dengan teliti.",
    step: 5,
  },
  QUALITY_CHECK: {
    label: "Quality Check",
    description: "Pemeriksaan akhir kebersihan dan kerapian sepatu.",
    step: 6,
  },
  READY: {
    label: "Siap Diambil / Diantar",
    description: "Sepatu sudah bersih dan siap diserahkan kembali.",
    step: 7,
  },
  COMPLETED: {
    label: "Selesai",
    description: "Pesanan telah selesai diterima kembali oleh customer.",
    step: 8,
  },
  CANCELLED: {
    label: "Dibatalkan",
    description: "Pesanan dibatalkan.",
    step: 0,
  },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Belum Dibayar",
  PENDING: "Menunggu Verifikasi",
  PAID: "Lunas",
  FAILED: "Gagal",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank",
  CASH: "Tunai (Cash)",
};

export const HANDOVER_LABELS: Record<HandoverMethod, string> = {
  DROPOFF: "Drop-off ke Toko",
  PICKUP: "Pick-up Dijemput",
};

export const ORDER_STATUS_LIST: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PAID",
  "RECEIVED",
  "QUEUED",
  "CLEANING",
  "QUALITY_CHECK",
  "READY",
  "COMPLETED",
  "CANCELLED",
];
