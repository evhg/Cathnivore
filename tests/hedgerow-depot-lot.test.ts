// Plan item 795: Hollowell's 2D depots stand on their own lot beside the road, never across a lane's lead-in, the
// field (every tower plot is in it) or each other; a depot beside its road has a forecourt joining it to the road.
import { describe, expect, it } from "vitest";
import { LEVELS } from "../games/hedgerow/src/levels";
import { boardDock, depotSpots, marginRoads, PHONE_DEPOT, type Layout } from "../games/hedgerow/src/theme";
import type { Level } from "../games/hedgerow/src/engine";

// The canvas sizes the 2D field gets at D (1440 x 900) and P (390 x 844), as render.ts resize() lays it out.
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

const SIZES = [
  { name: "D", w: 1025, h: 815, phone: false },
  { name: "P", w: 390, h: 650, phone: true },
];

describe("hedgerow depot lots (item 795)", () => {
  for (const sz of SIZES)
    it(`no depot meets a road, the field or another depot at ${sz.name}, every level`, () => {
      let placed = 0, yards = 0;
      for (const level of LEVELS) {
        const L = layoutFor(level, sz.w, sz.h, sz.phone);
        const sizes = [Math.round(L.cell * 2), Math.max(48, Math.round(L.cell * 1.3))];
        if (sz.phone) sizes.push(PHONE_DEPOT);
        const spots = depotSpots(level, L, sizes);
        const roads = marginRoads(level, L);
        const field = { x: L.offX, y: L.offY, w: level.cols * L.cell, h: level.rows * L.cell };
        spots.forEach((sp, k) => {
          const box = { x: sp.x, y: sp.y, w: sp.size, h: sp.size };
          const why = `level ${level.id} lane ${sp.lane} at ${sz.name}`;
          expect(meets(box, field), `${why}: on the field`).toBe(false);
          for (const rd of roads) expect(meets(box, rd), `${why}: on lane ${rd.lane}'s road`).toBe(false);
          spots.slice(k + 1).forEach((o) => expect(meets(box, { x: o.x, y: o.y, w: o.size, h: o.size }), `${why}: on another depot`).toBe(false));
          expect(box.x >= 0 && box.y >= 0 && box.x + box.w <= L.width && box.y + box.h <= L.height, `${why}: off the canvas`).toBe(true);
          if (sp.yard) {
            yards++;
            // The forecourt touches its own road and the building, and stays off the field.
            const own = roads.find((r) => r.lane === sp.lane)!;
            const grown = { x: sp.yard.x - 1, y: sp.yard.y - 1, w: sp.yard.w + 2, h: sp.yard.h + 2 };
            expect(meets(grown, own), `${why}: yard reaches its road`).toBe(true);
            expect(meets(grown, box), `${why}: yard reaches the building`).toBe(true);
            expect(meets(sp.yard, field), `${why}: yard on the field`).toBe(false);
          }
          placed++;
        });
      }
      // Most gates get a depot in the margin, and most of those stand beside their road with a forecourt.
      expect(placed).toBeGreaterThan(LEVELS.length * 0.5);
      expect(yards).toBeGreaterThan(placed * 0.3);
    });
});

// Plan item 838: a phone depot's TO GO board docks where it meets neither the field (its lane and towers), a margin
// road nor another depot, whenever any slot round the building is clear; and l34's lower board leaves the roof.
describe("hedgerow phone depot boards (item 838)", () => {
  const board = { w: 66, h: 41 };
  it("every level at P: a docked board meets no field, road or depot, and l34's lower one leaves the roof", () => {
    let docked = 0;
    for (const level of LEVELS) {
      const L = layoutFor(level, 390, 650, true);
      const spots = depotSpots(level, L, [Math.round(L.cell * 2), Math.max(48, Math.round(L.cell * 1.3)), PHONE_DEPOT]);
      const field = { x: L.offX, y: L.offY, w: level.cols * L.cell, h: level.rows * L.cell };
      const roads = marginRoads(level, L);
      const lots = spots.map((sp) => ({ x: sp.x, y: sp.y, w: sp.size, h: sp.size }));
      const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
      spots.forEach((sp, k) => {
        if (sp.size >= 100) return;
        const d = boardDock(level, L, lots[k]!, board, [...lots.filter((_, j) => j !== k), ...placed], sp.size < 72 ? 1.28 : 1);
        placed.push(d.box);
        const why = `level ${level.id} lane ${sp.lane}: ${d.side}`;
        const clear = !meets(d.box, field) && !roads.some((rd) => meets(d.box, rd)) && !lots.some((b, j) => j !== k && meets(d.box, b));
        // (plan item 916: where nothing is clear the fallback is the slot that covers least, not always the roof; it
        // still never stands on another depot)
        if (!clear) expect(lots.some((b, j) => j !== k && meets(d.box, b)), why).toBe(false);
        if (d.side !== "top" && clear) docked++;
        if (level.id === 34 && sp.y > L.height / 2) expect(d.side, why).not.toBe("top");
      });
    }
    expect(docked).toBeGreaterThan(0);
  });
});
