import { describe, expect, it } from "vitest";
import {
  buildDynamicQrisPayload,
  computeCrc16Ccitt,
  inspectQrisPayload,
  parseEmvTlv,
  pickUniqueCode,
  serializeEmvTlv,
} from "@/lib/qris";

function makeSampleStaticQris(): string {
  const body = serializeEmvTlv([
    { tag: "00", value: "01" },
    { tag: "01", value: "11" },
    { tag: "52", value: "5812" },
    { tag: "53", value: "360" },
    { tag: "58", value: "ID" },
    { tag: "59", value: "BERSIHINNIH SHOES" },
    { tag: "60", value: "BANDUNG BARAT" },
  ]);
  const withCrcPrefix = `${body}6304`;
  return `${withCrcPrefix}${computeCrc16Ccitt(withCrcPrefix)}`;
}

describe("EMVCo Merchant QRIS static-to-dynamic converter", () => {
  it("computes standard CRC16-CCITT correctly", () => {
    // Well-known test vector "123456789" -> 0x29B1
    expect(computeCrc16Ccitt("123456789")).toBe("29B1");
  });

  it("inspects valid static QRIS and rejects tampered CRC", () => {
    const sample = makeSampleStaticQris();
    const info = inspectQrisPayload(sample);
    expect(info.valid).toBe(true);
    expect(info.merchantName).toBe("BERSIHINNIH SHOES");
    expect(info.merchantCity).toBe("BANDUNG BARAT");
    expect(info.isDynamic).toBe(false);

    const tampered = `${sample.slice(0, -4)}0000`;
    expect(inspectQrisPayload(tampered).valid).toBe(false);
  });

  it("injects Tag 01=12, Tag 54=amount, and recalculates valid CRC16", () => {
    const sample = makeSampleStaticQris();
    const dynamicQris = buildDynamicQrisPayload(sample, 25000);

    const info = inspectQrisPayload(dynamicQris);
    expect(info.valid).toBe(true);
    expect(info.isDynamic).toBe(true);
    expect(info.merchantName).toBe("BERSIHINNIH SHOES");

    const tags = parseEmvTlv(dynamicQris);
    expect(tags?.find((t) => t.tag === "01")?.value).toBe("12");
    expect(tags?.find((t) => t.tag === "54")?.value).toBe("25000");
    expect(tags?.find((t) => t.tag === "58")?.value).toBe("ID");
  });

  it("picks collision-free unique payment codes within range", () => {
    const active = new Set([22501, 22502, 22503]);
    const code = pickUniqueCode(22500, active, 1, 5);
    expect([4, 5]).toContain(code);
    expect(active.has(22500 + code)).toBe(false);
  });
});
