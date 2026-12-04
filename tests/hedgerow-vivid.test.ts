import { describe, expect, it } from "vitest";
import { saturateColour } from "../games/hedgerow/src/vivid";

// Plan item 834: the field's towers are drawn with their palette's saturation lifted (and the crops' lowered).
const hsl = (c: string): [number, number, number] => {
  const m = /^#([0-9a-f]{6})$/i.exec(c) ?? /^rgba?\((\d+), (\d+), (\d+)/.exec(c);
  const [r, g, b] = m!.length === 2 ? [0, 2, 4].map((i) => parseInt(m![1]!.slice(i, i + 2), 16) / 255) : [m![1], m![2], m![3]].map((v) => Number(v) / 255);
  const mx = Math.max(r!, g!, b!);
  const mn = Math.min(r!, g!, b!);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  return [d, d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), l];
};

describe("saturateColour", () => {
  it("lifts a colour's saturation and keeps its lightness", () => {
    const [, s0, l0] = hsl("#c4433a");
    const out = saturateColour("#c4433a", 1.6);
    const [, s1, l1] = hsl(out);
    expect(s1).toBeGreaterThan(s0);
    expect(Math.abs(l1 - l0)).toBeLessThan(0.01);
  });
  it("lowers it below 1, leaves greys, gradients' strings it can't parse and alpha alone", () => {
    expect(hsl(saturateColour("#4c7a34", 0.9))[1]).toBeLessThan(hsl("#4c7a34")[1]);
    expect(saturateColour("#808080", 1.6)).toBe("#808080");
    expect(saturateColour("hsl(10, 50%, 50%)", 1.6)).toBe("hsl(10, 50%, 50%)");
    expect(saturateColour("rgba(255,255,255,0.45)", 1.6)).toBe("rgba(255,255,255,0.45)");
    expect(saturateColour("rgba(200,60,50,0.5)", 1.6)).toMatch(/, 0\.5\)$/);
  });
  it("doesn't lift a lifted colour again when it is read back and set", () => {
    const once = saturateColour("#7a5634", 1.6);
    expect(saturateColour(once, 1.6)).toBe(once);
  });
});
