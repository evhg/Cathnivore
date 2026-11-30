import { describe, expect, it } from "vitest";
import { keyDip } from "../games/cathode/src/render/keydip";

// Plan item 781: a class switch dips the pick's key light to a fifth and brings it back up, continuously.
describe("class switch key dip", () => {
  it("starts and ends whole, bottoms at a fifth through the dark, and never jumps", () => {
    expect(keyDip(0)).toBe(1);
    expect(keyDip(1)).toBe(1);
    expect(keyDip(0.45)).toBeCloseTo(0.2, 6);
    let prev = 1;
    for (let i = 1; i <= 200; i++) {
      const v = keyDip(i / 200);
      expect(v).toBeGreaterThanOrEqual(0.2 - 1e-9);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(v - prev)).toBeLessThan(0.05);
      prev = v;
    }
  });
});
