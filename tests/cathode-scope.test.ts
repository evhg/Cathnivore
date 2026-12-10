import { describe, expect, it } from "vitest";
import { Breath, SCOPE, breathSeconds, headshotBeat, holdMultiplier, swayAt } from "../games/cathode/src/sim/scope";

// Plan item 953: the Ghost's scope.
describe("the scope's breath", () => {
  it("holding the breath cuts the sway's amplitude by 60% or more, at any Nerve", () => {
    for (const nerve of [0, 10, 25, 60, 200]) {
      const b = new Breath(nerve);
      b.update(0.1, true, true);
      expect(b.holding).toBe(true);
      const held = Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(swayAt(i * 0.05, SCOPE.amp * b.mul)[1])));
      const free = Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(swayAt(i * 0.05, SCOPE.amp)[1])));
      expect(1 - held / free).toBeGreaterThanOrEqual(0.6);
    }
  });

  it("Nerve holds it longer and steadier", () => {
    expect(breathSeconds(25)).toBeGreaterThan(breathSeconds(0));
    expect(holdMultiplier(25)).toBeLessThan(holdMultiplier(0));
    expect(holdMultiplier(1000)).toBe(SCOPE.holdMulMin);
  });

  it("runs out into a gasp that can't be held, then refills", () => {
    const b = new Breath(0);
    let t = 0;
    while (b.gasp === 0 && t < 10) {
      b.update(0.05, true, true);
      t += 0.05;
    }
    expect(t).toBeCloseTo(breathSeconds(0), 1);
    expect(b.mul).toBe(SCOPE.gaspMul);
    b.update(0.05, true, true);
    expect(b.holding).toBe(false);
    for (let i = 0; i < 100; i++) b.update(0.05, false, true);
    expect(b.gasp).toBe(0);
    expect(b.share).toBe(1);
    expect(b.mul).toBe(1);
  });

  it("isn't held unscoped", () => {
    const b = new Breath(25);
    b.update(0.5, true, false);
    expect(b.holding).toBe(false);
    expect(b.share).toBe(1);
  });
});

describe("the scoped headshot beat", () => {
  it("drops time to 0.4 or less for 0.6-1.0 s", () => {
    const h = headshotBeat(false);
    expect(h.kind).toBe("slow");
    if (h.kind !== "slow") return;
    expect(h.scale).toBeLessThanOrEqual(0.4);
    expect(h.ms).toBeGreaterThanOrEqual(600);
    expect(h.ms).toBeLessThanOrEqual(1000);
  });

  it("under reduced motion is a fade, no slow motion", () => {
    expect(headshotBeat(true).kind).toBe("fade");
  });
});
