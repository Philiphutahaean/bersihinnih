import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("rate limiter", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("blocks requests exceeding limit within window and resets afterward", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("ip:1", { limit: 2, windowMs: 10_000 }, t0).allowed).toBe(true);
    expect(checkRateLimit("ip:1", { limit: 2, windowMs: 10_000 }, t0 + 1000).allowed).toBe(true);
    const blocked = checkRateLimit("ip:1", { limit: 2, windowMs: 10_000 }, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // After window passes, requests are allowed again
    const after = checkRateLimit("ip:1", { limit: 2, windowMs: 10_000 }, t0 + 11_000);
    expect(after.allowed).toBe(true);
  });
});
