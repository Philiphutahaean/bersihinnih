"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Instagram,
  Menu,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import PromoAnnouncementBar, {
  type BannerPromo,
} from "@/components/PromoAnnouncementBar";
import BookingModal from "@/components/BookingModal";
import {
  HANDOVER_LABELS,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import type {
  HandoverMethod,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";

export interface LandingService {
  id: string;
  slug: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  imageUrl: string;
  tone: string;
  isPopular: boolean;
}

export interface LandingPost {
  id: string;
  slug: string;
  category: string;
  title: string;
  readLabel: string;
  coverImage: string;
}

export interface LandingStoreConfig {
  storeAddress: string;
  storeLat: number | null;
  storeLng: number | null;
  pickupFee: number;
  instagramUrl: string | null;
  whatsappNumber: string | null;
  operatingHours: string | null;
}

interface TrackingOrder {
  bookingNumber: string;
  status: OrderStatus;
  handoverMethod: HandoverMethod;
  total: number;
  createdAt: string;
  customer: { name: string; phoneMasked: string };
  items: Array<{
    id: string;
    serviceName: string;
    shoeType: string;
    shoeBrand: string | null;
    quantity: number;
  }>;
  payment: {
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    qrCodeUrl: string | null;
  } | null;
  trackingEvents: Array<{
    id: string;
    status: OrderStatus;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function Reveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default function LandingClient({
  services,
  posts,
  storeConfig,
  bannerPromos = [],
}: {
  services: LandingService[];
  posts: LandingPost[];
  storeConfig: LandingStoreConfig;
  bannerPromos?: BannerPromo[];
}) {
  const heroRef = useRef<HTMLElement>(null);
  const servicesRef = useRef<HTMLElement>(null);
  const defaultService =
    services.find((s) => s.isPopular)?.id ?? services[0]?.id ?? "";

  const [menuOpen, setMenuOpen] = useState(false);

  // Tracking state
  const [trackingCode, setTrackingCode] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [trackingResult, setTrackingResult] = useState<TrackingOrder | null>(
    null,
  );

  // Booking modal trigger state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingServiceId, setBookingServiceId] = useState(defaultService);
  const [bookingPromoCode, setBookingPromoCode] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(".hero-copy > *", {
        y: 42,
        opacity: 0,
        duration: 0.85,
        stagger: 0.13,
        ease: "power3.out",
        delay: 0.15,
      });
      gsap.to(".hero-photo-main", {
        y: -35,
        ease: "none",
        scrollTrigger: {
          trigger: heroRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 1,
        },
      });
      gsap.utils.toArray<HTMLElement>(".gsap-reveal").forEach((element) => {
        gsap.from(element, {
          y: 55,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 86%", once: true },
        });
      });
      if (servicesRef.current) {
        gsap.from(".service-card", {
          y: 65,
          opacity: 0,
          duration: 0.75,
          stagger: 0.16,
          ease: "power3.out",
          scrollTrigger: {
            trigger: servicesRef.current,
            start: "top 72%",
            once: true,
          },
        });
      }
    });
    return () => ctx.revert();
  }, []);

  const openBooking = (serviceId?: string, prefillPromoCode?: string) => {
    setBookingServiceId(serviceId ?? defaultService);
    setBookingPromoCode(prefillPromoCode);
    setBookingOpen(true);
  };

  async function lookupTracking(codeToCheck: string) {
    const clean = codeToCheck.trim().toUpperCase();
    if (!clean) return;
    setTrackingLoading(true);
    setTrackingError("");
    setTrackingResult(null);
    try {
      const res = await fetch(
        `/api/tracking?code=${encodeURIComponent(clean)}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setTrackingError(data.error ?? "Pesanan tidak ditemukan.");
      } else {
        setTrackingResult(data.order);
      }
    } catch {
      setTrackingError("Gagal menghubungi server. Coba lagi sebentar lagi.");
    } finally {
      setTrackingLoading(false);
    }
  }

  async function handleTrackingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await lookupTracking(trackingCode);
  }

  function handleTrackFromModal() {
    setBookingOpen(false);
    const trackingEl = document.getElementById("tracking");
    trackingEl?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => {
      const input = document.getElementById("tracking-input");
      input?.focus();
    }, 350);
  }

  return (
    <main>
      <PromoAnnouncementBar
        promos={bannerPromos}
        onClaimPromo={(code) => openBooking(undefined, code)}
      />
      <header className="site-header">
        <a className="brand" href="#home" aria-label="Bersihinnih home">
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
        </a>
        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          {[
            ["Home", "#home"],
            ["About", "#about"],
            ["Services", "#services"],
            ["Pricing", "#pricing"],
            ["Blog", "#blog"],
            ["Check Progress", "#tracking"],
          ].map(([label, href]) => (
            <a key={label} href={href} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
        </nav>
        <button className="header-cta" onClick={() => openBooking()}>
          Book a Cleaning <ArrowUpRight size={16} />
        </button>
        <button
          className="mobile-menu"
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <section className="hero section-dark" id="home" ref={heroRef}>
        <div className="hero-glow glow-one" />
        <div className="hero-glow glow-two" />
        <div className="hero-inner">
          <div className="hero-copy">
            <Image
              className="hero-brand-logo"
              src="/brand/bersihinnih-logo.webp"
              alt="Logo Bersihinnih"
              width={104}
              height={99}
              priority
            />
            <span className="eyebrow light-eyebrow">
              <span /> SHOE CARE MADE SIMPLE
            </span>
            <h1>
              Your shoes,
              <br />
              our <em>care.</em>
            </h1>
            <p>
              Sepatu menemani setiap langkahmu. Saatnya kasih mereka perawatan
              yang pantas. Bersihinnih bantu sepatu kesayanganmu kembali bersih
              dan siap menemani aktivitasmu.
            </p>
            <div className="hero-actions">
              <button
                className="button button-yellow"
                onClick={() => openBooking()}
              >
                Book a Cleaning <ArrowUpRight size={18} />
              </button>
              <a className="text-link light-link" href="#services">
                Explore services <ArrowDown size={16} />
              </a>
            </div>
            <div className="hero-proof">
              <span className="proof-icon">
                <ShieldCheck size={17} />
              </span>
              <span>Practical care. Student-friendly prices.</span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-sticker sticker-top">
              FRESH
              <br />
              STEPS!
            </div>
            <div className="hero-photo hero-photo-side">
              <Image
                src="https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=700&q=85"
                alt="Sneakers ready for cleaning"
                fill
                sizes="(max-width: 800px) 35vw, 20vw"
              />
            </div>
            <div className="hero-photo hero-photo-main hero-photo-main-wrap">
              <Image
                src="https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=1000&q=90"
                alt="Clean sneakers"
                fill
                priority
                sizes="(max-width: 800px) 80vw, 38vw"
              />
            </div>
            <div className="hero-photo hero-photo-side second">
              <Image
                src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700&q=85"
                alt="Red sneaker detail"
                fill
                sizes="(max-width: 800px) 35vw, 20vw"
              />
            </div>
            <div className="bubble bubble-a" />
            <div className="bubble bubble-b" />
            <div className="bubble bubble-c" />
            <div className="hero-note">
              <Sparkles size={16} /> A little care goes a long way
            </div>
          </div>
        </div>
        <div className="hero-bottom">
          <span>MADE FOR EVERY STEP</span>
          <span>UNAI &amp; SURROUNDING AREA</span>
          <span>01 / 06</span>
        </div>
      </section>

      <section className="promise-strip">
        <div className="promise-item">
          <span className="promise-icon mint">
            <ShieldCheck />
          </span>
          <div>
            <strong>Careful cleaning</strong>
            <small>Perawatan dengan perhatian pada detail.</small>
          </div>
        </div>
        <div className="promise-item">
          <span className="promise-icon yellow">
            <Truck />
          </span>
          <div>
            <strong>Pickup &amp; drop-off</strong>
            <small>Pilihan penyerahan sepatu yang praktis.</small>
          </div>
        </div>
        <div className="promise-item">
          <span className="promise-icon coral">
            <Sparkles />
          </span>
          <div>
            <strong>Student-friendly</strong>
            <small>Harga ramah untuk aktivitas mahasiswa.</small>
          </div>
        </div>
      </section>

      <section className="about section-cream section-pad" id="about">
        <div className="about-visual gsap-reveal">
          <div className="about-backdrop" />
          <div className="about-image">
            <Image
              src="https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=1000&q=85"
              alt="Sneaker care workspace"
              fill
              sizes="(max-width: 800px) 90vw, 42vw"
            />
          </div>
          <div className="about-caption">
            <span className="caption-star">✳</span>
            <span>
              TAKE CARE OF
              <br />
              YOUR EVERY STEP
            </span>
          </div>
        </div>
        <div className="about-copy">
          <Reveal>
            <span className="eyebrow">OUR STORY</span>
            <h2>
              Good shoes deserve
              <br /> <em>good care.</em>
            </h2>
            <p>
              Bersihinnih berawal dari hal sederhana yang dekat dengan kehidupan
              mahasiswa UNAI. Sepatu dipakai hampir setiap hari untuk kuliah,
              organisasi, olahraga, hingga hangout. Namun, kesibukan dan
              kurangnya pengetahuan tentang perawatan sepatu sering membuat
              kebersihannya terlupakan.
            </p>
            <p>
              Kami hadir untuk memberikan solusi perawatan sepatu yang praktis,
              terjangkau, dan dapat diandalkan. Karena sepatu yang menemani
              banyak langkah juga layak mendapatkan perhatian.
            </p>
          </Reveal>
          <div className="mission-card">
            <span>OUR PROMISE</span>
            <strong>
              We take care of your shoes, so you can focus on your next step.
            </strong>
          </div>
        </div>
      </section>

      <section className="how section-cream section-pad">
        <div className="section-heading centered gsap-reveal">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>
            Clean shoes, <em>easy steps.</em>
          </h2>
          <p>Mulai dari memilih layanan sampai sepatu kembali ke tanganmu.</p>
        </div>
        <div className="steps-grid">
          {[
            [
              "01",
              "Choose your service",
              "Pilih jenis cleaning yang sesuai dengan kebutuhan sepatu.",
            ],
            [
              "02",
              "Book & hand over",
              "Isi detail booking, lalu pilih pickup atau drop-off.",
            ],
            [
              "03",
              "Track & enjoy",
              "Pantau progress pesanan dan nikmati sepatu yang lebih fresh.",
            ],
          ].map(([num, title, desc]) => (
            <Reveal key={num} className="step-card">
              <span className="step-number">{num}</span>
              <div className="step-bubbles">
                <i />
                <i />
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
              <ArrowUpRight className="step-arrow" size={20} />
            </Reveal>
          ))}
        </div>
      </section>

      <section
        className="services section-dark section-pad"
        id="services"
        ref={servicesRef}
      >
        <div className="section-heading light-heading">
          <span className="eyebrow light-eyebrow">OUR SERVICES</span>
          <h2>
            Give your shoes
            <br />
            the <em>care they need.</em>
          </h2>
          <p>
            Pilih perawatan yang paling sesuai dengan kondisi dan kebutuhan
            sepatumu.
          </p>
        </div>
        <div className="services-grid">
          {services.map((service, index) => (
            <article
              className={`service-card ${service.tone}`}
              key={service.id}
            >
              <div className="service-image">
                <Image
                  src={service.imageUrl}
                  alt={service.name}
                  fill
                  sizes="(max-width: 800px) 90vw, 30vw"
                />
              </div>
              {service.isPopular && (
                <span className="popular-tag">CUSTOMER FAVORITE</span>
              )}
              <div className="service-content">
                <div className="service-topline">
                  <span>SHOE CARE / 0{index + 1}</span>
                  <span>FROM</span>
                </div>
                <h3>{service.name}</h3>
                <p>{service.description}</p>
                <div className="service-bottom">
                  <strong>Rp{formatPrice(service.price)}</strong>
                  <button
                    aria-label={`Book ${service.name}`}
                    onClick={() => openBooking(service.id)}
                  >
                    <ArrowUpRight size={19} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pricing section-cream section-pad" id="pricing">
        <div className="section-heading centered">
          <span className="eyebrow">SIMPLE &amp; TRANSPARENT</span>
          <h2>
            Good care, <em>fair price.</em>
          </h2>
          <p>Harga jelas sejak awal. Tidak perlu bingung memilih perawatan.</p>
        </div>
        <div className="pricing-grid">
          {services.map((service) => (
            <motion.article
              whileHover={{ y: -9 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className={`price-card ${service.isPopular ? "featured" : ""}`}
              key={service.id}
            >
              {service.isPopular && (
                <span className="price-popular">MOST POPULAR</span>
              )}
              <span className="price-label">
                BERSIHINNIH / {service.name.split(" ")[0].toUpperCase()}
              </span>
              <h3>{service.name}</h3>
              <p>{service.description}</p>
              <div className="price-amount">
                <small>Rp</small>
                {formatPrice(service.price)}
              </div>
              <span className="per-pair">per pasang sepatu</span>
              <ul>
                {service.features.map((detail) => (
                  <li key={detail}>
                    <Check size={16} />
                    {detail}
                  </li>
                ))}
              </ul>
              <button
                className={
                  service.isPopular
                    ? "button button-green"
                    : "button button-outline"
                }
                onClick={() => openBooking(service.id)}
              >
                Choose this service <ArrowRight size={17} />
              </button>
            </motion.article>
          ))}
        </div>
        <p className="pricing-note">
          *Harga dan cakupan pengerjaan dapat disesuaikan dengan kondisi serta
          material sepatu.
        </p>
      </section>

      <section className="tracking section-dark section-pad" id="tracking">
        <div className="tracking-copy">
          <span className="eyebrow light-eyebrow">ORDER TRACKING</span>
          <h2>
            Curious about
            <br />
            your shoes? <em>Track them.</em>
          </h2>
          <p>
            Masukkan booking number untuk mengetahui perkembangan perawatan
            sepatumu secara langsung.
          </p>
        </div>
        <div className="tracking-box">
          <div className="tracking-icon">
            <Clock3 size={24} />
          </div>
          <h3>Track your order</h3>
          <p>
            Nomor booking bisa kamu temukan pada konfirmasi pesanan dari
            Bersihinnih.
          </p>
          <form onSubmit={handleTrackingSubmit}>
            <label htmlFor="tracking-input">BOOKING NUMBER</label>
            <input
              id="tracking-input"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="BNH-202612-XXXXXX"
              required
            />
            <button
              className="button button-yellow"
              type="submit"
              disabled={trackingLoading}
            >
              {trackingLoading ? "Mencari..." : "Check progress"}{" "}
              <ArrowUpRight size={17} />
            </button>
          </form>

          {trackingError && (
            <p className="tracking-feedback error" role="alert">
              {trackingError}
            </p>
          )}

          {trackingResult && (
            <div className="tracking-result">
              <div className="tracking-result-head">
                <div>
                  <strong>{trackingResult.bookingNumber}</strong>
                  <span>
                    {trackingResult.customer.name} ·{" "}
                    {trackingResult.customer.phoneMasked}
                  </span>
                </div>
                <span className="tracking-status-pill">
                  {ORDER_STATUS_META[trackingResult.status]?.label ??
                    trackingResult.status}
                </span>
              </div>

              <div className="tracking-meta-row">
                <span>
                  {trackingResult.items
                    .map(
                      (i) =>
                        `${i.serviceName} ×${i.quantity} (${i.shoeType}${i.shoeBrand ? ` ${i.shoeBrand}` : ""})`,
                    )
                    .join(", ")}
                </span>
                <strong>Rp{formatPrice(trackingResult.total)}</strong>
              </div>

              {trackingResult.payment && (
                <div className="tracking-meta-row muted">
                  <span>
                    {HANDOVER_LABELS[trackingResult.handoverMethod]} ·{" "}
                    {PAYMENT_METHOD_LABELS[trackingResult.payment.method]}
                  </span>
                  <span>
                    {PAYMENT_STATUS_LABELS[trackingResult.payment.status]}
                  </span>
                </div>
              )}

              <ol className="tracking-timeline">
                {trackingResult.trackingEvents.map((ev) => (
                  <li key={ev.id}>
                    <span className="timeline-dot" />
                    <div>
                      <strong>{ev.title}</strong>
                      {ev.description && <p>{ev.description}</p>}
                      <time>{formatDateTime(ev.createdAt)}</time>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <small>Tracking aktif setelah nomor booking resmi diterbitkan.</small>
        </div>
      </section>

      <section className="blog section-cream section-pad" id="blog">
        <div className="blog-heading">
          <div>
            <span className="eyebrow">THE CLEAN JOURNAL</span>
            <h2>
              Tips, stories &amp;
              <br />
              <em>fresh insights.</em>
            </h2>
          </div>
          <Link className="text-link" href="/blog">
            Explore all articles <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="blog-grid">
          {posts.map((post) => (
            <article className="blog-card" key={post.id}>
              <div className="blog-image">
                <Image
                  src={post.coverImage}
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
              <Link
                href={`/blog/${post.slug}`}
                aria-label={`Read ${post.title}`}
              >
                Read article <ArrowUpRight size={16} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="final-cta section-yellow" id="contact">
        <div className="cta-spark">✳</div>
        <span className="eyebrow">READY FOR A FRESH START?</span>
        <h2>
          Give your shoes
          <br />a little <em>love.</em>
        </h2>
        <p>Mulai perjalanan sepatu yang lebih bersih bersama Bersihinnih.</p>
        <button className="button button-dark" onClick={() => openBooking()}>
          Book a Cleaning <ArrowUpRight size={18} />
        </button>
      </section>

      <footer className="footer section-dark">
        <div className="footer-brand">
          <a
            className="footer-logo-link"
            href="#home"
            aria-label="Bersihinnih home"
          >
            <Image
              src="/brand/bersihinnih-logo.webp"
              alt="Logo Bersihinnih shoe cleaning"
              width={150}
              height={143}
            />
          </a>
          <p>
            Your shoes, our care.
            <br />
            Fresh steps start here.
          </p>
        </div>
        <div className="footer-column">
          <span>EXPLORE</span>
          <a href="#about">About us</a>
          <a href="#services">Services</a>
          <a href="#pricing">Pricing</a>
          <Link href="/blog">Journal</Link>
        </div>
        <div className="footer-column">
          <span>HELP</span>
          <a href="#tracking">Check progress</a>
          <a href="#contact">Contact</a>
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              openBooking();
            }}
          >
            Book a cleaning
          </a>
        </div>
        <div className="footer-column">
          <span>FOLLOW ALONG</span>
          {storeConfig.instagramUrl ? (
            <a
              href={storeConfig.instagramUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Instagram size={15} /> Instagram
            </a>
          ) : (
            <a href="#contact">
              <Instagram size={15} /> Instagram
            </a>
          )}
          <p>
            {storeConfig.operatingHours
              ? `UNAI & surrounding area · ${storeConfig.operatingHours}`
              : "UNAI & surrounding area"}
          </p>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Bersihinnih. All rights reserved.</span>
          <span>MADE WITH CARE, ONE PAIR AT A TIME.</span>
        </div>
      </footer>

      <BookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        services={services}
        storeConfig={storeConfig}
        bannerPromos={bannerPromos}
        initialServiceId={bookingServiceId}
        initialPromoCode={bookingPromoCode}
        onTrackBooking={handleTrackFromModal}
      />
    </main>
  );
}
