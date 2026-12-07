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

  // Slice 2: the kit reads in the dark: lit modules (balcony bulbs, fire-escape lamps, AC status LEDs) and
  // fly-posted shutters under their roller boxes, spread along the street (both halves).
  it("lights the kit: lamps, LEDs and fly-posters on both halves of the street", () => {
    for (const id of ["balconyLamp", "escapeLamp", "acLed", "flyPosters", "rollerBox"] as const) {
      const at = mods.filter((m) => m.id === id);
      expect(at.some((m) => m.z > 0), `${id} north`).toBe(true);
      expect(at.some((m) => m.z < 0), `${id} south`).toBe(true);
    }
  });

  it("keeps the phone's lit relief out (its 260k triangle budget) but its posters in", () => {
    const phone = new Set((buildLevel("phone").modules ?? []).map((m) => m.id));
    for (const id of ["balconyLamp", "escapeLamp", "acLed", "balcony"]) expect(phone.has(id as never), id).toBe(false);
    expect(phone.has("flyPosters")).toBe(true);
  });

  // Plan item 899: the opening street's shopfronts: eight or more different shop fronts within 30 m of the spawn,
  // on the phone too (the kit's interiors share one atlas and draw call).
  for (const q of ["high", "phone"] as const) {
    it(`builds 8+ distinct shopfront variants within 30 m of the spawn (${q})`, () => {
      const lv = q === "high" ? level : buildLevel("phone");
      const spawn = lv.markers.player![0]!;
      const near = (lv.shops ?? []).filter((s) => Math.hypot(s.x - spawn.x, s.z - spawn.z) <= 30);
      expect(new Set(near.map((s) => s.variant)).size, near.map((s) => `${s.variant}@${s.z.toFixed(1)}`).join(", ")).toBeGreaterThanOrEqual(8);
      expect(new Set(near.map((s) => s.name)).size).toBe(near.length);
      expect(lv.interiors.filter((i) => i.kind && i.kind !== "shelves").length).toBeGreaterThanOrEqual(8);
    });
  }
});
