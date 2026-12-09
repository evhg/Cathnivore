import { describe, expect, it } from "vitest";
import { TOWERS, type TowerKind } from "../games/hedgerow/src/engine";
import { ROLE_BASE, towerRole } from "../games/hedgerow/src/towerRole";
import { towerRole as rackRole } from "../games/hedgerow/src/roles";

// Plan item 926: each tower's role on the field (the rack's own reading), and the role colours 30+ degrees of hue apart.
const hue = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d === 0) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe("item 926: tower roles", () => {
  it("reads each tower's role as the rack names it", () => {
    expect(towerRole("stall")).toBe("earn");
    expect(towerRole("hall")).toBe("earn");
    expect(towerRole("hedgerow")).toBe("slow");
    expect(towerRole("beehive")).toBe("splash");
    expect(towerRole("cannon")).toBe("splash");
    expect(towerRole("pond")).toBe("splash");
    expect(towerRole("scarecrow")).toBe("shoot");
    expect(towerRole("tent")).toBe("boost");
    const word = { shot: "shoot", income: "earn", slow: "slow", splash: "splash", boost: "boost" } as const;
    for (const k of Object.keys(TOWERS) as TowerKind[]) expect(towerRole(k)).toBe(word[rackRole(k)]);
  });
  it("gives the roles hues 30 degrees or more apart", () => {
    const hs = Object.values(ROLE_BASE).map((c) => hue(c.top));
    for (let i = 0; i < hs.length; i++)
      for (let j = i + 1; j < hs.length; j++) {
        const d = Math.abs(hs[i]! - hs[j]!);
        expect(Math.min(d, 360 - d)).toBeGreaterThanOrEqual(30);
      }
  });
});
