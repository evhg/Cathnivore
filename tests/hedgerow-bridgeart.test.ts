// Plan item 770: the Saltmarsh swing bridge is drawn from parts (creek, deck, rails, pivot post, counterweight), not a
// slatted box: shut, its deck runs along the lane in timber; open, it has turned a quarter to lie across the lane,
// raised and red.
import { describe, expect, it } from "vitest";
import { bridgeParts } from "../games/hedgerow/src/bridgeart";

describe("the swing bridge's parts", () => {
  for (const open of [false, true])
    it(`has 4+ distinct parts ${open ? "open" : "shut"}`, () => {
      const names = new Set(bridgeParts(open).map((p) => p.name));
      for (const n of ["creek", "deck", "rail", "pivot", "counterweight"] as const) expect(names.has(n)).toBe(true);
      expect(bridgeParts(open).filter((p) => p.name === "rail")).toHaveLength(2);
    });
  it("shut, the deck carries the lane in timber; open, it lies across the lane in red", () => {
    const shut = bridgeParts(false).find((p) => p.name === "deck")!;
    const open = bridgeParts(true).find((p) => p.name === "deck")!;
    expect(shut.w).toBeGreaterThan(shut.h);
    expect(open.h).toBeGreaterThan(open.w);
    expect(shut.fill).not.toBe(open.fill);
    expect(open.fill.toLowerCase()).toBe("#c4433a");
    // open, the lane's way across the creek is clear water (the deck stands off the lane's far half)
    expect(open.x + open.w).toBeLessThan(0);
  });
});
