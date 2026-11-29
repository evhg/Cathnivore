import { describe, expect, it } from "vitest";
import { stackScale } from "../games/hedgerow/src/render";

// Plan item 766: a column of towers (l34's beehive, stall, beehive) read as one pile: each tall sprite covered the foot
// of the one above. A tower under a built plot now stands shorter, about its foot.
describe("item 766: stacked field towers", () => {
  const top = { col: 1, row: 5 };
  const mid = { col: 1, row: 6 };
  const side = { col: 2, row: 6 };
  it("shrinks only a tower with a built plot straight above it", () => {
    const towers = [top, mid, side];
    expect(stackScale(towers, top, 1.2)).toBe(1);
    expect(stackScale(towers, side, 1.2)).toBe(1);
    expect(stackScale(towers, mid, 1.2)).toBeLessThan(1);
  });
  it("keeps its top about 0.7 of a cell above its plot, never under 0.64x", () => {
    expect(stackScale([top, mid], mid, 1)).toBeCloseTo(0.7, 5);
    expect(stackScale([top, mid], mid, 2)).toBe(0.64);
    expect(stackScale([top, mid], mid, 0.6)).toBe(1);
  });
  it("counts a megastructure's annex as built", () => {
    const mega = { col: 0, row: 5, annex: [1, 5] as const };
    expect(stackScale([mega, mid], mid, 1.2)).toBeLessThan(1);
  });
});
