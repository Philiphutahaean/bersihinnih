import crypto from "crypto";
import QRCode from "qrcode";

/**
 * Picks a unique integer code (default 1..299) such that (baseAmount + code)
 * does not collide with any currently active unpaid/pending payment amounts.
 */
export function pickUniqueCode(
  baseAmount: number,
  activeAmounts: ReadonlySet<number>,
  min = 1,
  max = 299,
): number {
  const candidates: number[] = [];
  for (let c = min; c <= max; c++) {
    if (!activeAmounts.has(baseAmount + c)) {
      candidates.push(c);
    }
  }

  if (candidates.length > 0) {
    const idx = crypto.randomInt(0, candidates.length);
    return candidates[idx];
  }

  // Fallback range if all 1..299 are somehow occupied simultaneously
  for (let c = max + 1; c <= 999; c++) {
    if (!activeAmounts.has(baseAmount + c)) return c;
  }

  return crypto.randomInt(min, max + 1);
}

export interface QrisTag {
  tag: string;
  value: string;
}

export interface ParsedQrisInfo {
  valid: boolean;
  merchantName: string | null;
  merchantCity: string | null;
  countryCode: string | null;
  isDynamic: boolean;
  error?: string;
}

/**
 * Standard EMVCo CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF).
 */
export function computeCrc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseEmvTlv(payload: string): QrisTag[] | null {
  const clean = payload.trim();
  if (clean.length < 16) return null;

  const tags: QrisTag[] = [];
  let cursor = 0;

  while (cursor < clean.length) {
    if (cursor + 4 > clean.length) return null;
    const tag = clean.slice(cursor, cursor + 2);
    const lenStr = clean.slice(cursor + 2, cursor + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) return null;

    const len = Number(lenStr);
    const valueStart = cursor + 4;
    const valueEnd = valueStart + len;
    if (valueEnd > clean.length) return null;

    tags.push({ tag, value: clean.slice(valueStart, valueEnd) });
    cursor = valueEnd;
  }

  return tags;
}

export function serializeEmvTlv(tags: QrisTag[]): string {
  return tags
    .map(({ tag, value }) => {
      const len = String(value.length).padStart(2, "0");
      return `${tag}${len}${value}`;
    })
    .join("");
}

export function inspectQrisPayload(payload: string): ParsedQrisInfo {
  const clean = payload.trim();
  const tags = parseEmvTlv(clean);
  if (!tags || tags.length < 4) {
    return {
      valid: false,
      merchantName: null,
      merchantCity: null,
      countryCode: null,
      isDynamic: false,
      error: "Format QRIS EMVCo tidak valid.",
    };
  }

  const formatIndicator = tags.find((t) => t.tag === "00")?.value;
  if (formatIndicator !== "01") {
    return {
      valid: false,
      merchantName: null,
      merchantCity: null,
      countryCode: null,
      isDynamic: false,
      error: "Bukan string QRIS standar (Tag 00 harus 01).",
    };
  }

  const lastTag = tags[tags.length - 1];
  if (lastTag.tag === "63" && lastTag.value.length === 4) {
    const bodyWithoutCrc = clean.slice(0, -4);
    const expectedCrc = computeCrc16Ccitt(bodyWithoutCrc);
    if (expectedCrc !== lastTag.value.toUpperCase()) {
      return {
        valid: false,
        merchantName: null,
        merchantCity: null,
        countryCode: null,
        isDynamic: false,
        error: "Checksum CRC16 QRIS tidak cocok. Pastikan string QRIS utuh.",
      };
    }
  }

  const merchantName = tags.find((t) => t.tag === "59")?.value ?? null;
  const merchantCity = tags.find((t) => t.tag === "60")?.value ?? null;
  const countryCode = tags.find((t) => t.tag === "58")?.value ?? null;
  const initiationMethod = tags.find((t) => t.tag === "01")?.value ?? "11";

  if (!merchantName) {
    return {
      valid: false,
      merchantName: null,
      merchantCity,
      countryCode,
      isDynamic: initiationMethod === "12",
      error: "Nama merchant (Tag 59) tidak ditemukan pada QRIS.",
    };
  }

  return {
    valid: true,
    merchantName,
    merchantCity,
    countryCode,
    isDynamic: initiationMethod === "12",
  };
}

/**
 * Converts a static merchant QRIS string (e.g. GoPay Merchant) into a dynamic
 * QRIS string with an embedded exact IDR amount (Tag 54) and recalculated CRC16.
 */
export function buildDynamicQrisPayload(
  staticPayload: string,
  amountIdr: number,
): string {
  const cleanAmount = Math.round(amountIdr);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error("Nominal QRIS harus lebih dari 0.");
  }

  const inspection = inspectQrisPayload(staticPayload);
  if (!inspection.valid) {
    throw new Error(inspection.error ?? "String QRIS statis tidak valid.");
  }

  const parsedTags = parseEmvTlv(staticPayload.trim());
  if (!parsedTags) {
    throw new Error("Gagal mem-parsing QRIS.");
  }

  // Strip old amount (54) and CRC (63); force Point of Initiation (01) = "12" (dynamic)
  const filtered: QrisTag[] = [];
  let hasTag01 = false;
  for (const item of parsedTags) {
    if (item.tag === "54" || item.tag === "63") continue;
    if (item.tag === "01") {
      hasTag01 = true;
      filtered.push({ tag: "01", value: "12" });
    } else {
      filtered.push(item);
    }
  }

  if (!hasTag01) {
    filtered.splice(1, 0, { tag: "01", value: "12" });
  }

  const amountTag: QrisTag = { tag: "54", value: String(cleanAmount) };
  const countryIdx = filtered.findIndex((t) => t.tag === "58");
  if (countryIdx >= 0) {
    filtered.splice(countryIdx, 0, amountTag);
  } else {
    filtered.push(amountTag);
  }

  const withoutCrc = `${serializeEmvTlv(filtered)}6304`;
  const crc = computeCrc16Ccitt(withoutCrc);
  return `${withoutCrc}${crc}`;
}

export async function generateDynamicQrisDataUrl(
  staticPayload: string,
  amountIdr: number,
): Promise<{ payload: string; dataUrl: string; merchantName: string | null }> {
  const info = inspectQrisPayload(staticPayload);
  const dynamicPayload = buildDynamicQrisPayload(staticPayload, amountIdr);
  const dataUrl = await QRCode.toDataURL(dynamicPayload, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 340,
    color: {
      dark: "#153E31",
      light: "#FFFDF8",
    },
  });

  return {
    payload: dynamicPayload,
    dataUrl,
    merchantName: info.merchantName,
  };
}
