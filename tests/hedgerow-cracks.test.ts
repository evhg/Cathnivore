import { describe, expect, it } from "vitest";
import { crackStage, wearStage } from "../games/hedgerow/src/fleet";

describe("crack stages", () => {
  it("step with the shell left on a Heavy Plant", () => {
    expect(crackStage("plantdozer", 120, 120)).toBe(0);
    expect(crackStage("plantdozer", 80, 120)).toBe(1);
    expect(crackStage("plantdozer", 50, 120)).toBe(2);
    expect(crackStage("plantdozer", 20, 120)).toBe(3);
  });
  it("short shells never crack", () => {
    expect(crackStage("lorry", 1, 1)).toBe(0);
    expect(crackStage("van", 0, 1)).toBe(0);
  });
});

// Plan item 857: every vehicle wears as it takes damage: dents under 66%, smoke under 33%, sparks and a limp under 15%.
describe("wear stages", () => {
  it("step on hit points for every vehicle", () => {
    for (const kind of ["lorry", "van"]) {
      expect(wearStage(kind, 100, 100)).toBe(0);
      expect(wearStage(kind, 67, 100)).toBe(0);
      expect(wearStage(kind, 65, 100)).toBe(1);
      expect(wearStage(kind, 32, 100)).toBe(2);
      expect(wearStage(kind, 14, 100)).toBe(3);
      expect(wearStage(kind, 0, 100)).toBe(3);
    }
  });
  it("keep a long-shelled rung's crack stages", () => {
    for (const hp of [120, 80, 50, 20]) expect(wearStage("plantdozer", hp, 120)).toBe(crackStage("plantdozer", hp, 120));
  });
  it("never wear with no hit points to measure", () => expect(wearStage("lorry", 0, 0)).toBe(0));
});

// Plan item 857: the instanced fleet carries the stage in its per-instance colour: each stage darker than the last.
describe("3D wear tint", () => {
  it("darkens step by step and leaves a fresh vehicle untouched", async () => {
    const { WEAR_TINT, LIMP_ROLL } = await import("../games/hedgerow/src/render3d/rungs");
    expect(WEAR_TINT).toHaveLength(4);
    expect(WEAR_TINT[0]!.getHex()).toBe(0xffffff);
    const lum = WEAR_TINT.map((c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b);
    for (let i = 1; i < 4; i++) expect(lum[i]!).toBeLessThan(lum[i - 1]! - 0.1);
    expect(LIMP_ROLL).toBeGreaterThan(0);
    expect(LIMP_ROLL).toBeLessThan(0.15);
  });
});
