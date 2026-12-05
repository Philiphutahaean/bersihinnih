"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Sparkles, Tag, X } from "lucide-react";

export interface BannerPromo {
  id: string;
  code: string;
  title: string;
  bannerText: string;
  badgeLabel: string;
  benefitLabel: string;
}

/**
 * Playful inline SVG sneaker-bubble character matching Bersihinnih's
 * green/cream/yellow/coral palette with bouncy motion, blinking eyes,
 * and floating soap bubbles.
 */
export function SneakerMascot({ size = 40 }: { size?: number }) {
  return (
    <motion.span
      className="promo-mascot-wrap"
      aria-hidden="true"
      animate={{ y: [0, -3.5, 0], rotate: [-4, 4, -4] }}
      transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="promo-mascot-svg"
      >
        {/* Floating soap bubbles */}
        <circle
          cx="11"
          cy="16"
          r="5"
          fill="#B9E8D8"
          stroke="#153E31"
          strokeWidth="2"
          className="mascot-bubble-1"
        />
        <circle cx="9.5" cy="14.5" r="1.4" fill="#FFF5DF" />
        <circle
          cx="54"
          cy="13"
          r="3.8"
          fill="#FFF5DF"
          stroke="#153E31"
          strokeWidth="1.8"
          className="mascot-bubble-2"
        />

        {/* Twinkling sparkle */}
        <path
          d="M52 24L53.6 27.4L57 29L53.6 30.6L52 34L50.4 30.6L47 29L50.4 27.4L52 24Z"
          fill="#F16D52"
          className="mascot-sparkle"
        />

        {/* Sneaker upper body */}
        <path
          d="M11 39C11 29.5 16.5 22 24.5 22H31.5C34.2 22 36.2 24.2 37.5 27.2C39.2 31.2 43.2 33 48.5 34C52.5 34.7 55 37.5 55 41.5V45H11V39Z"
          fill="#FFF5DF"
          stroke="#153E31"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Collar accent */}
        <path
          d="M14.5 29.5C17 25 21 22.5 25.5 22.5H30.5"
          stroke="#205C46"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Coral laces */}
        <path
          d="M34 27.5L39 25.8M36.5 31.5L41.8 29.8"
          stroke="#F16D52"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Midsole & green outsole */}
        <rect
          x="9"
          y="44"
          width="48"
          height="7.5"
          rx="3.75"
          fill="#205C46"
          stroke="#153E31"
          strokeWidth="2.6"
        />
        <line
          x1="15"
          y1="47.8"
          x2="49"
          y2="47.8"
          stroke="#FFDA55"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="5 4"
        />

        {/* Cute blinking eyes & happy smile */}
        <g className="mascot-eyes">
          <circle cx="22.5" cy="34.5" r="2.3" fill="#153E31" />
          <circle cx="30.5" cy="34.5" r="2.3" fill="#153E31" />
          <circle cx="23.2" cy="33.7" r="0.8" fill="#FFF5DF" />
          <circle cx="31.2" cy="33.7" r="0.8" fill="#FFF5DF" />
        </g>
        {/* Rosy cheeks */}
        <ellipse cx="18.2" cy="37.4" rx="2.3" ry="1.4" fill="#F16D52" opacity="0.65" />
        <ellipse cx="34.8" cy="37.4" rx="2.3" ry="1.4" fill="#F16D52" opacity="0.65" />
        {/* Happy smile */}
        <path
          d="M24 38.2C25.3 40 27.7 40 29 38.2"
          stroke="#153E31"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </motion.span>
  );
}

export default function PromoAnnouncementBar({
  promos,
  onClaimPromo,
  previewMode = false,
}: {
  promos: BannerPromo[];
  onClaimPromo?: (promoCode: string) => void;
  previewMode?: boolean;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (promos.length === 0) return null;

  const primaryPromo = promos[0];

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          className={`promo-banner ${previewMode ? "promo-banner-preview" : ""}`}
          role="region"
          aria-label="Pengumuman Promo Bersihinnih"
          initial={previewMode ? false : { height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="promo-banner-inner">
            <div className="promo-banner-character">
              <SneakerMascot size={previewMode ? 36 : 42} />
              <span className="promo-live-badge">
                <Sparkles size={11} />
                {primaryPromo.badgeLabel}
              </span>
            </div>

            <div className="promo-marquee-viewport">
              <div className="promo-marquee-track">
                {[0, 1].map((dupIndex) => (
                  <div
                    className="promo-marquee-group"
                    key={dupIndex}
                    aria-hidden={dupIndex === 1}
                  >
                    {promos.map((promo) => (
                      <span
                        className="promo-marquee-item"
                        key={`${dupIndex}-${promo.id}`}
                      >
                        <strong className="promo-marquee-title">
                          {promo.title}:
                        </strong>{" "}
                        <span>{promo.bannerText}</span>
                        <span className="promo-code-chip">
                          <Tag size={11} />
                          {promo.code}
                        </span>
                        <span className="promo-marquee-star">✳</span>
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="promo-banner-actions">
              <motion.button
                type="button"
                whileHover={{ scale: 1.05, y: -1 }}
                whileTap={{ scale: 0.96 }}
                className="promo-claim-btn"
                onClick={() => onClaimPromo?.(primaryPromo.code)}
              >
                Klaim {primaryPromo.code}
                <ArrowUpRight size={14} />
              </motion.button>
              {!previewMode && (
                <button
                  type="button"
                  className="promo-dismiss-btn"
                  aria-label="Tutup banner promo"
                  onClick={() => setDismissed(true)}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
