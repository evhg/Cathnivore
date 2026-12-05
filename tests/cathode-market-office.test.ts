// Plan item 868: Crisp's market office closes the market street's vista: a lit front square to the street at the
// quay's end, facing the arrival (+z), with its blade, its parapet lightbox and lit windows, east of the flyover's
// middle pier (which hides x -2..2 down there from the spawn).
import { describe, expect, it } from "vitest";
import { OFFICE_FRONT as F, buildLevel } from "../games/cathode/src/render/level";

describe("NIGHT SHIFT market office front (plan item 868)", () => {
  for (const q of ["phone", "high"] as const) {
    const level = buildLevel(q);
    const onFront = (p: { x: number; y: number; z: number }) => p.x >= F.min.x - 0.7 && p.x <= F.max.x + 0.2 && p.y >= F.min.y && p.y <= F.max.y && p.z >= F.max.z - 0.05 && p.z <= F.max.z + 0.5;

    it(`${q}: its signs face the arrival, the blade vertical and named for Crisp`, () => {
      const signs = level.signs.filter((s) => onFront(s.center) && s.normal.z > 0.99);
      const blade = signs.find((s) => s.style === "blade");
      expect(blade?.text).toContain("CRISP");
      expect(blade!.h).toBeGreaterThan(blade!.w * 4);
      expect(signs.some((s) => s.text === "MARKET OFFICE")).toBe(true);
    });

    it(`${q}: its windows are lit and the south block's own windows step aside`, () => {
      const wins = level.windows.filter((w) => onFront(w.pos) && w.normal.z > 0.99);
      expect(wins.length).toBeGreaterThanOrEqual(6);
      expect(wins.filter((w) => w.lit > 0).length).toBeGreaterThanOrEqual(6);
      // No other window draws over the front (the block's grid skips its span).
      const others = level.windows.filter((w) => Math.abs(w.pos.z - (F.min.z + 0.03)) < 0.01 && w.pos.x > F.min.x - 0.6 && w.pos.x < F.max.x + 0.6);
      expect(others).toEqual([]);
    });

    it(`${q}: sits clear of the road's middle, where the flyover's pier hides the far end from the spawn`, () => {
      expect(F.min.x).toBeGreaterThanOrEqual(2);
    });
  }
});
