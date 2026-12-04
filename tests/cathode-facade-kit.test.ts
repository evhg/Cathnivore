// Plan item 842: the market street's facades are built from a kit of modules (shopfronts, fascias, awnings, neon on
// brackets, plates, windows with surrounds, piers, balconies, AC units, downpipes, fire escapes, wires, LED strips),
// not flat slabs with window decals: every 20 m of the street shows six or more distinct modules.
import { describe, expect, it } from "vitest";
import { L, buildLevel } from "../games/cathode/src/render/level";

describe("NIGHT SHIFT facade kit (plan item 842)", () => {
  const level = buildLevel("high");
  const mods = level.modules ?? [];

  it("has eight or more module kinds in the kit", () => {
    expect(new Set(mods.map((m) => m.id)).size).toBeGreaterThanOrEqual(8);
  });

  it("shows six or more distinct modules in every 20 m of the street", () => {
    for (let z = L.zSouth; z + 20 <= L.zNorth; z += 5) {
      const ids = new Set(mods.filter((m) => m.z >= z && m.z < z + 20).map((m) => m.id));
      expect(ids.size, `z ${z}..${z + 20}: ${[...ids].join(", ")}`).toBeGreaterThanOrEqual(6);
    }
  });
});
