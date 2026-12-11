// Plan item 974: a lane's road leaves the field through the edge its gate stands on, never down a column of plots.
import { describe, expect, it } from "vitest";
import { gateOut, laneCellsOf, seaSide } from "../games/hedgerow/src/engine";
import { LEVELS, levelById } from "../games/hedgerow/src/levels";

describe("gateOut", () => {
  it("steps off the field from every gate, except where only the act's sea lies that way", () => {
    for (const L0 of LEVELS) {
      const l = levelById(L0.id)!;
      for (const path of [l.path, l.path2]) {
        if (!path || path.length < 2) continue;
        const [c, r] = path[0]!;
        const { dx, dy } = gateOut(l, path);
        expect(Math.abs(dx) + Math.abs(dy), `l${l.id}`).toBe(1);
        const nc = c + dx, nr = r + dy;
        const off = nc < 0 || nr < 0 || nc >= l.cols || nr >= l.rows;
        if (!off) {
          // Only a coastal gate on its sea edge keeps the first leg's line (l21's road runs on down the shore column).
          const side = c <= 0 ? "left" : c >= l.cols - 1 ? "right" : r >= l.rows - 1 ? "bottom" : null;
          // (a gate on the top edge keeps its line too: no room for a depot under a phone's HUD)
          if (side !== null) expect(side, `l${l.id} lead-in at ${nc},${nr}`).toBe(seaSide(l));
          else expect(r, `l${l.id}`).toBe(0);
          expect(laneCellsOf(l).has(`${c - dx},${r - dy}`), `l${l.id}`).toBe(true);
        }
      }
    }
  });

  it("turns l62's right-hand gate out to the right, not down the plots", () => {
    const l = levelById(62)!;
    expect(l.path[0]).toEqual([8, 4]);
    expect(gateOut(l, l.path)).toEqual({ dx: 1, dy: 0 });
  });

  it("keeps a gate whose first leg already points off the field", () => {
    expect(gateOut({ id: 1, cols: 5, rows: 5 }, [[0, 2], [3, 2]])).toEqual({ dx: -1, dy: 0 });
    expect(gateOut({ id: 1, cols: 5, rows: 5 }, [[2, 0], [2, 3]])).toEqual({ dx: 0, dy: -1 });
  });
});
