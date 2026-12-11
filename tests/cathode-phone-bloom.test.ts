// Plan item 981: the phone's bloom draws round glows, not squares, and drops its widest mips.
import { describe, expect, it } from "vitest";
import { PHONE_BLOOM_FACTORS, softGaussian } from "../games/cathode/src/render/post";

describe("phone bloom", () => {
  it("weighs each blur kernel as a Gaussian whose tail fades out (UnrealBloom's own ends at 0.6 of the centre: a box)", () => {
    for (const r of [3, 5, 7, 9, 11]) {
      const w = softGaussian(r);
      expect(w).toHaveLength(r);
      expect(w[0]).toBe(1);
      for (let i = 1; i < r; i++) expect(w[i]!).toBeLessThan(w[i - 1]!);
      // the tail at most about half of UnrealBloom's own (sigma = radius)
      expect(w[r - 1]!).toBeLessThan(0.55 * Math.exp((-0.5 * (r - 1) ** 2) / (r * r)));
    }
  });
  it("keeps the tight mips and drops the two widest", () => {
    expect(PHONE_BLOOM_FACTORS).toHaveLength(5);
    expect(PHONE_BLOOM_FACTORS[0]).toBe(1);
    expect(PHONE_BLOOM_FACTORS.slice(3)).toEqual([0, 0]);
  });
});
