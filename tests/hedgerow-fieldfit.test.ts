import { describe, expect, it } from "vitest";
import { LEVELS } from "../games/hedgerow/src/levels";
import { laneCellsOf } from "../games/hedgerow/src/engine";
import { coverage, fit2dCell, playBounds } from "../games/hedgerow/src/fieldfit";
import { fieldCoverage, fitCamera3d } from "../games/hedgerow/src/render3d/camerafit";

// Plan item 844: every level's playable bounds, and both views fitting them at a phone's and a desktop's stage.
describe("hedgerow field fit", () => {
  it("each level's playable bounds hold its whole lane and every plot", () => {
    for (const l of LEVELS) {
      const b = playBounds(l);
      expect(b.c1 - b.c0, `level ${l.id}`).toBeGreaterThan(2);
      expect(b.r1 - b.r0, `level ${l.id}`).toBeGreaterThan(2);
      for (const k of laneCellsOf(l)) {
        const [c, r] = k.split(",").map(Number) as [number, number];
        if (c < 0 || r < 0 || c >= l.cols || r >= l.rows) continue;
        expect(c >= b.c0 && c < b.c1 && r >= b.r0 && r < b.r1, `level ${l.id} lane ${k}`).toBe(true);
      }
    }
  });

  // Stage sizes: an upright phone's field under its HUD and shop; a desktop's stage beside the panel.
  const stages = [
    { name: "phone", w: 390, h: 600, strip: 41 },
    { name: "desktop", w: 1060, h: 820, strip: 0 },
  ];
  for (const st of stages)
    it(`2D fills >= 85% of the ${st.name} stage along its limiting axis, the depot's strip counted`, () => {
      for (const l of LEVELS) {
        const b = playBounds(l);
        const cols = b.c1 - b.c0;
        const rows = b.r1 - b.r0;
        const cell = fit2dCell(cols, rows, st.w, st.h, st.strip);
        const box = { x: 0, y: 0, w: cols * cell + st.strip, h: rows * cell };
        expect(coverage(box, st.w, st.h), `level ${l.id}`).toBeGreaterThanOrEqual(0.85);
      }
    });

  for (const st of stages)
    it(`3D fills >= 85% of the ${st.name} stage along its limiting axis`, () => {
      const seen = new Set<string>();
      for (const l of LEVELS) {
        const b = playBounds(l);
        const key = `${b.c1 - b.c0}x${b.r1 - b.r0}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const aspect = st.w / st.h;
        const c = fieldCoverage(b.c1 - b.c0, b.r1 - b.r0, aspect, fitCamera3d(b.c1 - b.c0, b.r1 - b.r0, aspect));
        expect(Math.max(c.box[2] - c.box[0], c.box[3] - c.box[1]), `${key}`).toBeGreaterThanOrEqual(0.85);
      }
    });
});
