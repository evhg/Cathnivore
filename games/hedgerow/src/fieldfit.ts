import { isPlot, laneCellsOf, type Level } from "./engine";

/**
 * Plan item 844: the camera fits the field. A level's playable bounds (its lane and its plots, in cells) are computed
 * once, and both views fit them: the 2D view's cell size (`fit2dCell`) and the 3D camera (`fitCamera3d`, item 78).
 * On every level so far the bounds are the whole grid (landmarks stand inside it, the act's scenery outside), which
 * the unit test checks, so a level that leaves an edge row of pure scenery still frames its play, not its margin.
 */
export interface CellBox {
  c0: number;
  r0: number;
  /** Exclusive. */
  c1: number;
  /** Exclusive. */
  r1: number;
}

const cache = new WeakMap<Level, CellBox>();

export function playBounds(level: Level): CellBox {
  const hit = cache.get(level);
  if (hit) return hit;
  const lane = laneCellsOf(level);
  let c0 = level.cols;
  let r0 = level.rows;
  let c1 = 0;
  let r1 = 0;
  for (let r = 0; r < level.rows; r++)
    for (let c = 0; c < level.cols; c++)
      if (lane.has(`${c},${r}`) || isPlot(level, c, r)) {
        c0 = Math.min(c0, c);
        r0 = Math.min(r0, r);
        c1 = Math.max(c1, c + 1);
        r1 = Math.max(r1, r + 1);
      }
  const box = c1 > c0 ? { c0, r0, c1, r1 } : { c0: 0, r0: 0, c1: level.cols, r1: level.rows };
  cache.set(level, box);
  return box;
}

/**
 * The 2D cell size (CSS px) that fits a field of `cols` x `rows` cells in a `w` x `h` canvas: a third of a cell of
 * margin across, 0.6 of a cell down (tall sprites at the top), less `strip` px of the act's land kept on an upright
 * phone's gate side for its depot (item 576).
 */
export function fit2dCell(cols: number, rows: number, w: number, h: number, strip = 0): number {
  return Math.floor(Math.min((w - Math.abs(strip)) / (cols + 0.3), h / (rows + 0.6)));
}

/** How much of the canvas a projected box fills along its limiting axis (the larger of its two shares, each clipped to the canvas). */
export function coverage(box: { x: number; y: number; w: number; h: number }, w: number, h: number): number {
  const sx = Math.max(0, Math.min(box.x + box.w, w) - Math.max(box.x, 0)) / w;
  const sy = Math.max(0, Math.min(box.y + box.h, h) - Math.max(box.y, 0)) / h;
  return Math.max(sx, sy);
}
