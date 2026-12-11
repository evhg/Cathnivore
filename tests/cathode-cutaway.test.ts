// Plan item 948: the takedown cutaway's rules (sim/cutaway.ts).
import { describe, expect, it } from "vitest";
import { CUTAWAY, cutawayMs, cutawayPhase, cutawaySide, cutPose, wantCutaway } from "../games/cathode/src/sim/cutaway";

describe("takedown cutaway", () => {
  it("lasts 1.2-1.8 s and hands back once home", () => {
    expect(cutawayMs()).toBeGreaterThanOrEqual(1200);
    expect(cutawayMs()).toBeLessThan(1800);
    expect(cutawayPhase(0, false)).toMatchObject({ k: 0, done: false });
    expect(cutawayPhase(CUTAWAY.holdMs, false).k).toBe(0);
    const mid = cutawayPhase(CUTAWAY.holdMs + CUTAWAY.easeMs / 2, false).k;
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
    expect(cutawayPhase(cutawayMs(), false).done).toBe(true);
  });

  it("creeps in over the hold, and holds still and cuts home under reduced motion", () => {
    expect(cutawayPhase(CUTAWAY.holdMs / 2, false).creep).toBeGreaterThan(0);
    expect(cutawayPhase(CUTAWAY.holdMs / 2, true).creep).toBe(0);
    expect(cutawayPhase(CUTAWAY.holdMs + 1, true).k).toBe(1);
    expect(cutawayPhase(CUTAWAY.holdMs - 1, true).k).toBe(0);
  });

  it("follows the setting: every takedown, the first of a job, or none", () => {
    expect([0, 1, 5].map((n) => wantCutaway("on", n))).toEqual([true, true, true]);
    expect([0, 1, 5].map((n) => wantCutaway("first", n))).toEqual([true, false, false]);
    expect([0, 1, 5].map((n) => wantCutaway("off", n))).toEqual([false, false, false]);
  });

  it("stands the lens on a clear side, then away from the brighter light", () => {
    expect(cutawaySide(2.5, { left: null, right: null })).toBe(1);
    expect(cutawaySide(2.5, { left: 1.2, right: null })).toBe(-1);
    expect(cutawaySide(2.5, { left: null, right: 0.4 })).toBe(1);
    expect(cutawaySide(2.5, { left: 1.0, right: 2.0 })).toBe(-1);
    expect(cutawaySide(2.5, { left: null, right: null }, { left: 0.9, right: 0.3 })).toBe(-1);
    expect(cutawaySide(2.5, { left: null, right: null }, { left: 0.4, right: 0.35 })).toBe(1);
  });
  it("poses her by the finisher's kind", () => {
    expect(cutPose("blunt")).toBe("td-strike");
    expect(cutPose("shot")).toBe("td-shot");
    expect(cutPose("choke")).toBe("td-choke");
    expect(cutPose(undefined)).toBe("td-strike");
  });
});
