"use client";

import { FormEvent, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  Clock3,
  Copy,
  Crosshair,
  Download,
  Home,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Truck,
  Upload,
  X,
} from "lucide-react";
import type {
  HandoverMethod,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";
import { HANDOVER_LABELS } from "@/lib/constants";
import type { BannerPromo } from "@/components/PromoAnnouncementBar";
import type {
  LandingService,
  LandingStoreConfig,
} from "@/components/LandingClient";

export interface BookingResult {
  bookingNumber: string;
  status: OrderStatus;
  handoverMethod: HandoverMethod;
  subtotal: number;
  pickupFee: number;
  discount: number;
  promoCode: string | null;
  uniqueCode?: number;
  total: number;
  payableAmount?: number;
  serviceName: string;
  quantity: number;
  payment: {
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    provider?: string | null;
    qrCodeUrl: string | null;
    paymentUrl: string | null;
    proofUrl?: string | null;
    expiresAt?: string | null;
    merchantName?: string | null;
  } | null;
  gatewayConfigured: boolean;
  gatewayNote: string | null;
}

const SHOE_TYPE_CHIPS = [
  "Sneakers",
  "Canvas",
  "Running",
  "Suede",
  "Leather",
  "Boots",
];

const PICKUP_AREAS = [
  "Kampus / Asrama UNAI",
  "Parongpong",
  "Cihanjuang",
  "Setiabudi",
  "Lembang",
];

function formatPrice(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

export default function BookingModal({
  open,
  onClose,
  services,
  storeConfig,
  bannerPromos,
  initialServiceId,
  initialPromoCode,
  onTrackBooking,
}: {
  open: boolean;
  onClose: () => void;
  services: LandingService[];
  storeConfig: LandingStoreConfig;
  bannerPromos: BannerPromo[];
  initialServiceId: string;
  initialPromoCode?: string;
  onTrackBooking: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Service & Shoe
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [quantity, setQuantity] = useState(1);
  const [shoeType, setShoeType] = useState("Sneakers");
  const [shoeBrand, setShoeBrand] = useState("");
  const [careNotes, setCareNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Step 2: Handover & Structured Pickup Location
  const [handoverMethod, setHandoverMethod] = useState<"DROPOFF" | "PICKUP">(
    "DROPOFF",
  );
  const [pickupArea, setPickupArea] = useState("");
  const [pickupStreet, setPickupStreet] = useState("");
  const [pickupLandmark, setPickupLandmark] = useState("");
  const [pickupCoords, setPickupCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState("");

  // Step 3: Customer, Payment & Promo
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    title: string;
    discount: number;
    benefitLabel: string;
  } | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoError, setPromoError] = useState("");

  // Submission & Result
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(
    null,
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [proofError, setProofError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    const expIso = bookingResult?.payment?.expiresAt;
    if (!expIso || proofUploaded) {
      setRemainingSeconds(null);
      return;
    }
    const deadlineMs = new Date(expIso).getTime();
    if (Number.isNaN(deadlineMs)) return;

    const tick = () => {
      const diff = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [bookingResult, proofUploaded]);

  const paymentExpired = remainingSeconds === 0 && !proofUploaded;
  const formattedCountdown =
    remainingSeconds !== null
      ? `${String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:${String(remainingSeconds % 60).padStart(2, "0")}`
      : null;

  async function validatePromo(
    rawCode: string,
    serviceIdOverride?: string,
    qtyOverride?: number,
  ) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      setPromoError("");
      return;
    }
    setPromoChecking(true);
    setPromoError("");
    try {
      const res = await fetch("/api/promos/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: clean,
          serviceId: serviceIdOverride ?? selectedServiceId,
          quantity: qtyOverride ?? quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoError(data.error ?? "Kode promo tidak dapat digunakan.");
      } else {
        setAppliedPromo(data.promo);
        setPromoCodeInput(data.promo.code);
      }
    } catch {
      setPromoError("Gagal memeriksa kode promo.");
    } finally {
      setPromoChecking(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setBookingError("");
    setBookingResult(null);
    setProofUploaded(false);
    setProofError("");
    setPromoError("");
    setGpsError("");
    if (initialServiceId) setSelectedServiceId(initialServiceId);
    if (initialPromoCode) {
      setPromoCodeInput(initialPromoCode);
      void validatePromo(initialPromoCode, initialServiceId, quantity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialServiceId, initialPromoCode]);

  const selectedServiceObj =
    services.find((s) => s.id === selectedServiceId) ?? services[0];
  const estimatedSubtotal = (selectedServiceObj?.price ?? 0) * quantity;
  const estimatedPickupFee =
    handoverMethod === "PICKUP" ? storeConfig.pickupFee : 0;
  const estimatedDiscount = appliedPromo?.discount ?? 0;
  const estimatedTotal = Math.max(
    0,
    estimatedSubtotal + estimatedPickupFee - estimatedDiscount,
  );

  const hasStoreCoordinates = Boolean(
    storeConfig.storeLat !== null &&
      storeConfig.storeLng !== null &&
      Number.isFinite(storeConfig.storeLat) &&
      Number.isFinite(storeConfig.storeLng),
  );
  const storeMapEmbedUrl = hasStoreCoordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${Number(storeConfig.storeLng) - 0.004}%2C${Number(storeConfig.storeLat) - 0.003}%2C${Number(storeConfig.storeLng) + 0.004}%2C${Number(storeConfig.storeLat) + 0.003}&layer=mapnik&marker=${storeConfig.storeLat}%2C${storeConfig.storeLng}`
    : "";
  const storeDirectionsUrl = hasStoreCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${storeConfig.storeLat}%2C${storeConfig.storeLng}`
    : "";

  const pickupMapEmbedUrl = pickupCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${pickupCoords.lng - 0.0035}%2C${pickupCoords.lat - 0.0025}%2C${pickupCoords.lng + 0.0035}%2C${pickupCoords.lat + 0.0025}&layer=mapnik&marker=${pickupCoords.lat}%2C${pickupCoords.lng}`
    : "";

  function composePickupAddress(): string {
    const parts: string[] = [];
    if (pickupArea.trim()) parts.push(`[${pickupArea.trim()}]`);
    if (pickupStreet.trim()) parts.push(pickupStreet.trim());
    if (pickupLandmark.trim()) parts.push(`Patokan: ${pickupLandmark.trim()}`);
    if (pickupCoords) {
      parts.push(
        `(Maps: https://maps.google.com/?q=${pickupCoords.lat.toFixed(6)},${pickupCoords.lng.toFixed(6)})`,
      );
    }
    return parts.join(" · ");
  }

  async function handleDetectGps() {
    setGpsError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Browser ini belum mendukung deteksi GPS otomatis.");
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPickupCoords({ lat, lng });

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { headers: { "Accept-Language": "id" } },
          );
          if (res.ok) {
            const data = (await res.json()) as { display_name?: string };
            if (data.display_name && !pickupStreet.trim()) {
              setPickupStreet(data.display_name);
            }
          }
        } catch {
          // Coordinates still saved even if reverse geocoding is offline
          if (!pickupStreet.trim()) {
            setPickupStreet(`Titik GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
          }
        } finally {
          setLocatingGps(false);
        }
      },
      () => {
        setLocatingGps(false);
        setGpsError(
          "Izin lokasi ditolak atau gagal terdeteksi. Silakan isi alamat manual di bawah.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setUploadingPhoto(true);
    setBookingError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error ?? "Gagal mengunggah foto.");
      } else {
        setPhotoUrl(data.url);
      }
    } catch {
      setBookingError("Gagal mengunggah foto sepatu.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handleNextStep() {
    setBookingError("");
    if (step === 1) {
      if (!selectedServiceId) {
        setBookingError("Pilih paket layanan terlebih dahulu.");
        return;
      }
      if (!shoeType.trim() || shoeType.trim().length < 2) {
        setBookingError("Isi jenis sepatu minimal 2 karakter.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (handoverMethod === "PICKUP") {
        const composed = composePickupAddress();
        if (composed.length < 8 || !pickupStreet.trim()) {
          setBookingError(
            "Isi alamat jalan / nama kost penjemputan terlebih dahulu.",
          );
          return;
        }
      }
      setStep(3);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      handleNextStep();
      return;
    }

    setBookingError("");

    if (customerName.trim().length < 2) {
      setBookingError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (customerPhone.trim().length < 9) {
      setBookingError("Nomor WhatsApp / HP wajib diisi dengan benar.");
      return;
    }
    if (
      customerEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
    ) {
      setBookingError("Format email tidak valid.");
      return;
    }

    setBookingLoading(true);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          serviceId: selectedServiceId,
          shoeType,
          shoeBrand,
          quantity,
          handoverMethod,
          pickupAddress:
            handoverMethod === "PICKUP" ? composePickupAddress() : "",
          paymentMethod,
          photoUrl,
          careNotes,
          promoCode: appliedPromo?.code ?? promoCodeInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error ?? "Gagal menyimpan booking.");
      } else {
        setBookingResult(data.booking);
        setCustomerName("");
        setCustomerPhone("");
        setCustomerEmail("");
        setShoeBrand("");
        setPickupArea("");
        setPickupStreet("");
        setPickupLandmark("");
        setPickupCoords(null);
        setCareNotes("");
        setPhotoUrl("");
        setPromoCodeInput("");
        setAppliedPromo(null);
        setQuantity(1);
      }
    } catch {
      setBookingError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setBookingLoading(false);
    }
  }

  async function handleUploadProof(file: File | undefined) {
    if (!file || !bookingResult) return;
    setUploadingProof(true);
    setProofError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        setProofError(upData.error ?? "Gagal mengunggah bukti bayar.");
        return;
      }

      const proofRes = await fetch("/api/payments/proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingNumber: bookingResult.bookingNumber,
          proofUrl: upData.url,
        }),
      });
      const proofData = await proofRes.json();
      if (!proofRes.ok) {
        setProofError(proofData.error ?? "Gagal menyimpan bukti bayar.");
      } else {
        setProofUploaded(true);
      }
    } catch {
      setProofError("Gagal terhubung ke server saat mengunggah bukti.");
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleCopyCode(code: string) {
    let copied = false;

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== "undefined") {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = code;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, code.length);
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  }

  const stepsMeta = [
    { num: 1 as const, label: "Layanan" },
    { num: 2 as const, label: "Lokasi" },
    { num: 3 as const, label: "Konfirmasi" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="booking-modal booking-wizard"
            initial={{ y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Fixed Wizard Header */}
            <div className="wizard-header">
              <div className="wizard-header-top">
                <div>
                  <span className="eyebrow">
                    {bookingResult ? "BOOKING CONFIRMED" : "LET'S GET STARTED"}
                  </span>
                  <h2>
                    {bookingResult ? (
                      <>
                        Pesananmu <em>tercatat!</em>
                      </>
                    ) : (
                      <>
                        Book your <em>cleaning.</em>
                      </>
                    )}
                  </h2>
                </div>
                <button
                  type="button"
                  className="wizard-close-btn"
                  onClick={onClose}
                  aria-label="Close booking"
                >
                  <X size={18} />
                </button>
              </div>

              {!bookingResult && (
                <div className="wizard-stepper" role="tablist">
                  {stepsMeta.map((s) => {
                    const isDone = step > s.num;
                    const isCurrent = step === s.num;
                    return (
                      <button
                        key={s.num}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        className={`wizard-step-pill ${isCurrent ? "current" : ""} ${isDone ? "done" : ""}`}
                        onClick={() => {
                          if (s.num < step) {
                            setBookingError("");
                            setStep(s.num);
                          }
                        }}
                      >
                        <span className="wizard-step-num">
                          {isDone ? <Check size={12} /> : s.num}
                        </span>
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {bookingResult ? (
              <div className="wizard-body">
                <p className="wizard-lead">
                  Simpan nomor booking di bawah ini untuk memantau progress
                  perawatan sepatumu kapan saja.
                </p>

                <div className="booking-code-box">
                  <div>
                    <small>BOOKING NUMBER</small>
                    <strong>{bookingResult.bookingNumber}</strong>
                  </div>
                  <button
                    type="button"
                    className="copy-code-btn"
                    onClick={() =>
                      void handleCopyCode(bookingResult.bookingNumber)
                    }
                  >
                    {copiedCode ? <Check size={15} /> : <Copy size={15} />}
                    {copiedCode ? "Tersalin" : "Salin"}
                  </button>
                </div>

                <div className="booking-summary-box">
                  <div>
                    <span>Layanan</span>
                    <strong>
                      {bookingResult.serviceName} × {bookingResult.quantity}
                    </strong>
                  </div>
                  <div>
                    <span>Penyerahan</span>
                    <strong>
                      {HANDOVER_LABELS[bookingResult.handoverMethod]}
                    </strong>
                  </div>
                  {bookingResult.pickupFee > 0 && (
                    <div>
                      <span>Biaya Jemput</span>
                      <strong>Rp{formatPrice(bookingResult.pickupFee)}</strong>
                    </div>
                  )}
                  {bookingResult.discount > 0 && (
                    <div className="summary-discount">
                      <span>
                        Promo{" "}
                        {bookingResult.promoCode
                          ? `(${bookingResult.promoCode})`
                          : ""}
                      </span>
                      <strong>-Rp{formatPrice(bookingResult.discount)}</strong>
                    </div>
                  )}
                  {(bookingResult.uniqueCode ?? 0) > 0 && (
                    <div>
                      <span>Kode Unik Verifikasi</span>
                      <strong>+Rp{formatPrice(bookingResult.uniqueCode ?? 0)}</strong>
                    </div>
                  )}
                  <div className="summary-total">
                    <span>Total Bayar</span>
                    <strong>
                      Rp
                      {formatPrice(
                        bookingResult.payableAmount ??
                          bookingResult.payment?.amount ??
                          bookingResult.total,
                      )}
                    </strong>
                  </div>
                </div>

                {formattedCountdown && (
                  <div
                    className={`payment-countdown-banner ${paymentExpired ? "expired" : ""}`}
                    role="status"
                  >
                    <Clock3 size={16} />
                    {paymentExpired ? (
                      <span>
                        <strong>Batas waktu 5 menit telah habis.</strong>{" "}
                        Pesanan dibatalkan otomatis — silakan buat booking baru.
                      </span>
                    ) : (
                      <span>
                        Selesaikan pembayaran dalam{" "}
                        <strong>{formattedCountdown}</strong> sebelum pesanan
                        dibatalkan otomatis.
                      </span>
                    )}
                  </div>
                )}

                {bookingResult.payment?.qrCodeUrl && !paymentExpired && (
                  <div className="qris-box">
                    <small>
                      SCAN QRIS ·{" "}
                      {bookingResult.payment.merchantName || "BERSIHINNIH"}
                    </small>
                    <strong className="qris-amount-tag">
                      Rp
                      {formatPrice(
                        bookingResult.payableAmount ??
                          bookingResult.payment.amount ??
                          bookingResult.total,
                      )}
                    </strong>
                    {(bookingResult.uniqueCode ?? 0) > 0 && (
                      <span className="qris-unique-note">
                        Termasuk kode unik +Rp{bookingResult.uniqueCode} untuk
                        pencocokan otomatis di GoPay Merchant
                      </span>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bookingResult.payment.qrCodeUrl}
                      alt="QRIS Pembayaran Bersihinnih"
                    />
                    <div className="qris-actions">
                      <a
                        href={bookingResult.payment.qrCodeUrl}
                        download={`QRIS-${bookingResult.bookingNumber}.png`}
                        className="qris-download-btn"
                      >
                        <Download size={14} /> Simpan Gambar QRIS
                      </a>
                    </div>
                  </div>
                )}

                {bookingResult.payment &&
                  !paymentExpired &&
                  bookingResult.payment.provider !== "midtrans" &&
                  bookingResult.payment.method !== "CASH" && (
                    <div className="proof-upload-card">
                      {proofUploaded ? (
                        <span className="upload-done-tag">
                          <Check size={15} /> Bukti pembayaran diterima! Admin
                          akan segera mengonfirmasi pesananmu.
                        </span>
                      ) : (
                        <>
                          <strong>Sudah bayar? Kirim bukti transfer</strong>
                          <small>
                            Unggah screenshot pembayaran GoPay / m-banking agar
                            admin langsung memverifikasi.
                          </small>
                          <label className="upload-pill-btn">
                            <Upload size={14} />
                            {uploadingProof
                              ? "Mengunggah bukti..."
                              : "Upload Bukti Pembayaran"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              hidden
                              onChange={(e) =>
                                void handleUploadProof(e.target.files?.[0])
                              }
                            />
                          </label>
                          {proofError && (
                            <p className="admin-form-error" role="alert">
                              {proofError}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}

                {bookingResult.gatewayNote && (
                  <div className="modal-info">
                    <ShieldCheck size={18} />
                    <span>{bookingResult.gatewayNote}</span>
                  </div>
                )}

                <button
                  type="button"
                  className="button button-green modal-submit"
                  onClick={() => onTrackBooking()}
                >
                  Ke Bagian Lacak Pesanan <ArrowUpRight size={17} />
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="wizard-form-shell">
                <div className="wizard-body">
                  <AnimatePresence mode="wait">
                    {step === 1 && (
                      <motion.div
                        key="step-1"
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -18 }}
                        transition={{ duration: 0.18 }}
                        className="wizard-step-pane"
                      >
                        <div className="wizard-field-group">
                          <span className="wizard-label">PILIH PAKET LAYANAN</span>
                          <div className="wizard-service-grid">
                            {services.map((s) => {
                              const active = s.id === selectedServiceId;
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  className={`wizard-service-card ${active ? "selected" : ""}`}
                                  onClick={() => {
                                    setSelectedServiceId(s.id);
                                    if (appliedPromo) {
                                      void validatePromo(
                                        appliedPromo.code,
                                        s.id,
                                        quantity,
                                      );
                                    }
                                  }}
                                >
                                  {s.isPopular && (
                                    <span className="wizard-popular-dot">
                                      <Sparkles size={10} /> Favorit
                                    </span>
                                  )}
                                  <strong>{s.name}</strong>
                                  <span>Rp{formatPrice(s.price)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="wizard-inline-qty">
                          <div>
                            <span className="wizard-label">JUMLAH PASANG</span>
                            <small className="wizard-hint">
                              Rp{formatPrice(selectedServiceObj?.price ?? 0)} / pasang
                            </small>
                          </div>
                          <div className="qty-stepper">
                            <button
                              type="button"
                              aria-label="Kurangi jumlah pasang"
                              onClick={() => {
                                const next = Math.max(1, quantity - 1);
                                setQuantity(next);
                                if (appliedPromo) {
                                  void validatePromo(
                                    appliedPromo.code,
                                    selectedServiceId,
                                    next,
                                  );
                                }
                              }}
                            >
                              <Minus size={14} />
                            </button>
                            <strong>{quantity}</strong>
                            <button
                              type="button"
                              aria-label="Tambah jumlah pasang"
                              onClick={() => {
                                const next = Math.min(20, quantity + 1);
                                setQuantity(next);
                                if (appliedPromo) {
                                  void validatePromo(
                                    appliedPromo.code,
                                    selectedServiceId,
                                    next,
                                  );
                                }
                              }}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="wizard-field-group">
                          <span className="wizard-label">JENIS SEPATU</span>
                          <div className="wizard-chips">
                            {SHOE_TYPE_CHIPS.map((type) => (
                              <button
                                key={type}
                                type="button"
                                className={`wizard-chip ${shoeType === type ? "selected" : ""}`}
                                onClick={() => setShoeType(type)}
                              >
                                {type}
                              </button>
                            ))}
                          </div>
                          <div className="wizard-two-col">
                            <input
                              type="text"
                              value={shoeType}
                              onChange={(e) => setShoeType(e.target.value)}
                              placeholder="Jenis / material sepatu"
                              required
                            />
                            <input
                              type="text"
                              value={shoeBrand}
                              onChange={(e) => setShoeBrand(e.target.value)}
                              placeholder="Merek (opsional: Nike, Compass...)"
                            />
                          </div>
                        </div>

                        <div className="wizard-field-group">
                          <span className="wizard-label">
                            FOTO &amp; CATATAN (OPSIONAL)
                          </span>
                          <div className="wizard-extras-row">
                            <label
                              htmlFor="wizard-photo"
                              className="upload-pill-btn"
                            >
                              <Upload size={14} />
                              {uploadingPhoto
                                ? "Mengunggah..."
                                : photoUrl
                                  ? "Foto terunggah (Ganti)"
                                  : "Upload foto sepatu"}
                            </label>
                            <input
                              id="wizard-photo"
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              hidden
                              onChange={(e) =>
                                void handlePhotoUpload(e.target.files?.[0])
                              }
                            />
                            {photoUrl && (
                              <span className="upload-done-tag">
                                <Check size={13} /> Foto siap
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            value={careNotes}
                            onChange={(e) => setCareNotes(e.target.value)}
                            placeholder="Catatan khusus: noda kopi, bahan suede sensitif, dll."
                          />
                        </div>
                      </motion.div>
                    )}

                    {step === 2 && (
                      <motion.div
                        key="step-2"
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -18 }}
                        transition={{ duration: 0.18 }}
                        className="wizard-step-pane"
                      >
                        <div className="wizard-field-group">
                          <span className="wizard-label">
                            PILIH CARA PENYERAHAN
                          </span>
                          <div className="handover-options">
                            <button
                              type="button"
                              className={`handover-option ${handoverMethod === "DROPOFF" ? "selected" : ""}`}
                              onClick={() => setHandoverMethod("DROPOFF")}
                            >
                              <Store size={19} />
                              <span>
                                <strong>Drop-off</strong>
                                <small>Antar langsung ke toko</small>
                              </span>
                              {handoverMethod === "DROPOFF" && <Check size={17} />}
                            </button>
                            <button
                              type="button"
                              className={`handover-option ${handoverMethod === "PICKUP" ? "selected" : ""}`}
                              onClick={() => setHandoverMethod("PICKUP")}
                            >
                              <Truck size={19} />
                              <span>
                                <strong>Pick-up</strong>
                                <small>
                                  {storeConfig.pickupFee > 0
                                    ? `Dijemput (+Rp${formatPrice(storeConfig.pickupFee)})`
                                    : "Dijemput tim kami"}
                                </small>
                              </span>
                              {handoverMethod === "PICKUP" && <Check size={17} />}
                            </button>
                          </div>
                        </div>

                        {handoverMethod === "DROPOFF" ? (
                          <div className="store-location-card">
                            <div className="store-location-heading">
                              <span className="store-pin">
                                <MapPin size={18} />
                              </span>
                              <div>
                                <strong>Lokasi toko Bersihinnih</strong>
                                <small>{storeConfig.storeAddress}</small>
                              </div>
                            </div>
                            {hasStoreCoordinates ? (
                              <>
                                <iframe
                                  className="store-map"
                                  title="Peta lokasi toko Bersihinnih"
                                  src={storeMapEmbedUrl}
                                  loading="lazy"
                                  referrerPolicy="no-referrer-when-downgrade"
                                />
                                <a
                                  className="map-directions"
                                  href={storeDirectionsUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Navigation size={15} /> Petunjuk arah ke toko{" "}
                                  <ArrowUpRight size={14} />
                                </a>
                              </>
                            ) : (
                              <div className="map-unconfigured">
                                <MapPin size={22} />
                                <strong>Pin peta belum diatur</strong>
                                <span>
                                  Owner bisa mengatur koordinat toko melalui
                                  menu Admin &gt; Settings.
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="pickup-card">
                            <div className="pickup-card-head">
                              <div className="pickup-card-title">
                                <span className="store-pin">
                                  <Truck size={17} />
                                </span>
                                <div>
                                  <strong>Detail Lokasi Penjemputan</strong>
                                  <small>
                                    Gunakan GPS atau pilih area agar kurir cepat
                                    menemukanmu.
                                  </small>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="gps-detect-btn"
                                disabled={locatingGps}
                                onClick={() => void handleDetectGps()}
                              >
                                {locatingGps ? (
                                  <Loader2 size={14} className="spin-icon" />
                                ) : (
                                  <Crosshair size={14} />
                                )}
                                {locatingGps ? "Mencari..." : "Lokasi Saya"}
                              </button>
                            </div>

                            {gpsError && (
                              <p className="pickup-gps-msg">{gpsError}</p>
                            )}

                            <div className="pickup-area-section">
                              <span className="wizard-sub-label">
                                AREA TERDEKAT
                              </span>
                              <div className="wizard-chips">
                                {PICKUP_AREAS.map((area) => (
                                  <button
                                    key={area}
                                    type="button"
                                    className={`wizard-chip ${pickupArea === area ? "selected" : ""}`}
                                    onClick={() =>
                                      setPickupArea(
                                        pickupArea === area ? "" : area,
                                      )
                                    }
                                  >
                                    {area}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="pickup-structured-fields">
                              <div className="icon-input-wrap">
                                <MapPin size={15} />
                                <input
                                  type="text"
                                  value={pickupStreet}
                                  onChange={(e) =>
                                    setPickupStreet(e.target.value)
                                  }
                                  placeholder="Nama jalan, nomor rumah, nama kost / gedung asrama"
                                  required
                                />
                              </div>
                              <div className="icon-input-wrap">
                                <Home size={15} />
                                <input
                                  type="text"
                                  value={pickupLandmark}
                                  onChange={(e) =>
                                    setPickupLandmark(e.target.value)
                                  }
                                  placeholder="Patokan lokasi (mis. gerbang hijau, lantai 2 kamar 14)"
                                />
                              </div>
                            </div>

                            {pickupCoords && (
                              <div className="pickup-map-preview">
                                <iframe
                                  className="store-map pickup-mini-map"
                                  title="Pin lokasi penjemputan"
                                  src={pickupMapEmbedUrl}
                                  loading="lazy"
                                />
                                <span className="pickup-pin-badge">
                                  <Check size={12} /> Pin GPS tersimpan untuk
                                  kurir
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {step === 3 && (
                      <motion.div
                        key="step-3"
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -18 }}
                        transition={{ duration: 0.18 }}
                        className="wizard-step-pane"
                      >
                        <div className="wizard-field-group">
                          <span className="wizard-label">DATA PEMESAN</span>
                          <div className="wizard-two-col">
                            <input
                              type="text"
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder="Nama lengkap"
                              required
                            />
                            <input
                              type="tel"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              placeholder="No. WhatsApp (0812xxxx)"
                              required
                            />
                          </div>
                          <input
                            type="email"
                            value={customerEmail}
                            onChange={(e) => setCustomerEmail(e.target.value)}
                            placeholder="Email (opsional untuk bukti pesanan)"
                          />
                        </div>

                        <div className="wizard-field-group">
                          <span className="wizard-label">METODE PEMBAYARAN</span>
                          <div className="payment-cards-grid">
                            {(
                              [
                                ["QRIS", "QRIS", "Scan instan", QrCode],
                                [
                                  "BANK_TRANSFER",
                                  "Transfer",
                                  "Konfirmasi admin",
                                  Building2,
                                ],
                                ["CASH", "Tunai", "Bayar di tempat", Banknote],
                              ] as const
                            ).map(([value, title, sub, Icon]) => (
                              <button
                                key={value}
                                type="button"
                                className={`payment-card-opt ${paymentMethod === value ? "selected" : ""}`}
                                onClick={() => setPaymentMethod(value)}
                              >
                                <Icon size={17} />
                                <strong>{title}</strong>
                                <small>{sub}</small>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="wizard-field-group">
                          <span className="wizard-label">
                            KODE PROMO (OPSIONAL)
                          </span>
                          <div className="promo-input-row">
                            <input
                              type="text"
                              value={promoCodeInput}
                              onChange={(e) => {
                                setPromoCodeInput(e.target.value.toUpperCase());
                                if (appliedPromo) setAppliedPromo(null);
                                setPromoError("");
                              }}
                              placeholder="Contoh: FRESH20"
                            />
                            <button
                              type="button"
                              className="promo-apply-btn"
                              disabled={promoChecking || !promoCodeInput.trim()}
                              onClick={() => void validatePromo(promoCodeInput)}
                            >
                              {promoChecking ? "Cek..." : "Terapkan"}
                            </button>
                          </div>
                          {bannerPromos.length > 0 && !appliedPromo && (
                            <div className="promo-quick-chips">
                              {bannerPromos.slice(0, 2).map((bp) => (
                                <button
                                  key={bp.id}
                                  type="button"
                                  className="promo-quick-chip"
                                  onClick={() => void validatePromo(bp.code)}
                                >
                                  <Tag size={11} /> Pakai {bp.code} (
                                  {bp.benefitLabel})
                                </button>
                              ))}
                            </div>
                          )}
                          {appliedPromo && (
                            <div className="promo-applied-pill">
                              <span>
                                <Check size={13} />{" "}
                                <strong>{appliedPromo.code}</strong> aktif ·
                                Hemat Rp{formatPrice(appliedPromo.discount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAppliedPromo(null);
                                  setPromoCodeInput("");
                                }}
                              >
                                Hapus
                              </button>
                            </div>
                          )}
                          {promoError && (
                            <p className="admin-form-error" role="alert">
                              {promoError}
                            </p>
                          )}
                        </div>

                        <div className="booking-summary-box compact">
                          <div>
                            <span>
                              {selectedServiceObj?.name} × {quantity}
                            </span>
                            <strong>Rp{formatPrice(estimatedSubtotal)}</strong>
                          </div>
                          {estimatedPickupFee > 0 && (
                            <div>
                              <span>Biaya Pick-up</span>
                              <strong>
                                +Rp{formatPrice(estimatedPickupFee)}
                              </strong>
                            </div>
                          )}
                          {estimatedDiscount > 0 && (
                            <div className="summary-discount">
                              <span>Diskon ({appliedPromo?.code})</span>
                              <strong>
                                -Rp{formatPrice(estimatedDiscount)}
                              </strong>
                            </div>
                          )}
                          <div className="summary-total">
                            <span>Total Bayar</span>
                            <strong>Rp{formatPrice(estimatedTotal)}</strong>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {bookingError && (
                    <p className="admin-form-error" role="alert">
                      {bookingError}
                    </p>
                  )}
                </div>

                {/* Fixed Wizard Footer */}
                <div className="wizard-footer">
                  {step > 1 ? (
                    <button
                      type="button"
                      className="wizard-back-btn"
                      onClick={() => {
                        setBookingError("");
                        setStep((prev) => (prev === 3 ? 2 : 1));
                      }}
                    >
                      <ArrowLeft size={15} /> Kembali
                    </button>
                  ) : (
                    <div className="wizard-footer-total">
                      <small>ESTIMASI TOTAL</small>
                      <strong>Rp{formatPrice(estimatedTotal)}</strong>
                    </div>
                  )}

                  {step < 3 ? (
                    <button
                      type="button"
                      className="button button-green wizard-next-btn"
                      onClick={handleNextStep}
                    >
                      Lanjut <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="button button-green wizard-next-btn"
                      disabled={bookingLoading || uploadingPhoto}
                    >
                      {bookingLoading ? "Memproses..." : "Konfirmasi Booking"}{" "}
                      <Check size={16} />
                    </button>
                  )}
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
