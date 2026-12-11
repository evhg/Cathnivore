import { describe, expect, it } from "vitest";
import { ROAD_MIN, ROAD_UP, roadScale } from "../games/hedgerow/src/render";

describe("plan item 974: a tower under a road stands inside its plot", () => {
  it("is whole with no road where its art reaches", () => {
    expect(roadScale(1.2, 0.6, 0.3, false, false)).toBe(1);
  });
  it("shrinks about its foot so its top stops at the plot's top edge", () => {
    const k = roadScale(1.0, 0.4, 0.3, true, false);
    expect(k).toBeLessThan(1);
    expect(k * (1.0 + 0.3) - 0.3).toBeCloseTo(ROAD_UP, 5);
  });
  it("a plinth wider than its plot narrows beside a road", () => {
    expect(roadScale(0.4, 0.6, 0.3, false, true) * 0.6).toBeCloseTo(ROAD_UP, 5);
  });
  it("a short tower is untouched, a very tall one floors at ROAD_MIN", () => {
    expect(roadScale(0.45, 0.45, 0.3, true, true)).toBe(1);
    expect(roadScale(3, 0.5, 0.3, true, false)).toBe(ROAD_MIN);
  });
});
