// Plan item 955: Pell stands beside a depot, never on the field, a road, a depot or its forecourt, inside the canvas.
import { describe, expect, it } from "vitest";
import { LEVELS } from "../games/hedgerow/src/levels";
import { depotSpots, marginRoads, pellSpot, PHONE_DEPOT, type Layout } from "../games/hedgerow/src/theme";
import type { Level } from "../games/hedgerow/src/engine";

// (as tests/hedgerow-depot-lot.test.ts lays the 2D field out at D and P)
function layoutFor(level: Level, w: number, h: number, phone: boolean): Layout {
  const gates = [level.path[0], level.path2?.[0]].filter((g): g is [number, number] => !!g);
  const strip = !phone ? 0 : gates.some(([c]) => c <= 1) ? 41 : gates.some(([c]) => c >= level.cols - 2) ? -41 : 0;
  const cell = Math.floor(Math.min((w - Math.abs(strip)) / (level.cols + 0.3), h / (level.rows + 0.6)));
  const spare = w - cell * level.cols;
  const offX = Math.floor(strip > 0 ? strip + (spare - strip) / 2 : strip < 0 ? (spare + strip) / 2 : spare * 0.5);
  const offY = Math.floor((h - cell * level.rows) / 2 + cell * 0.15);
  return { width: w, height: h, cell, offX, offY };
}
const meets = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("hedgerow pell spot (item 955)", () => {
  for (const sz of [{ n: "D", w: 1025, h: 815, phone: false }, { n: "P", w: 390, h: 650, phone: true }])
    it(`stands clear beside a depot at ${sz.n} on most levels`, () => {
      let placed = 0, depots = 0;
      for (const level of LEVELS) {
        const L = layoutFor(level, sz.w, sz.h, sz.phone);
        const sizes = [Math.round(L.cell * 2), Math.max(48, Math.round(L.cell * 1.3))];
        if (sz.phone) sizes.push(PHONE_DEPOT);
        const spots = depotSpots(level, L, sizes);
        if (!spots.length) continue;
        depots++;
        const lots = spots.map((sp) => ({ lane: sp.lane, x: sp.x, y: sp.y, w: sp.size, h: sp.size, rep: sp.size < 72 ? 1.28 : 1, yard: sp.yard }));
        const b = pellSpot(level, L, lots, []);
        if (!b) continue;
        placed++;
        const why = `level ${level.id} at ${sz.n}`;
        expect(meets(b, { x: L.offX, y: L.offY, w: level.cols * L.cell, h: level.rows * L.cell }), `${why}: on the field`).toBe(false);
        for (const rd of marginRoads(level, L)) expect(meets(b, rd), `${why}: on a road`).toBe(false);
        for (const lot of lots) expect(meets(b, lot), `${why}: on a depot`).toBe(false);
        expect(b.x >= 8 && b.y >= 8 && b.x + b.w <= L.width - 8 && b.y + b.h <= L.height - 8, `${why}: off the canvas`).toBe(true);
      }
      expect(placed, `placed ${placed} of ${depots}`).toBeGreaterThan(depots * (sz.phone ? 0.4 : 0.6));
    });
});
