import type { Level } from "./engine";

/**
 * Plan item 923: what a level's 3D still shows (its field: size, lanes, terrain, oaks, barns, fords, set pieces), as a
 * short hash. `scripts/hedgerow-stills-manifest.ts` records each level's when its still is shot, and
 * tests/hedgerow-stills.test.ts fails when a level's field changes after its still (its postcard) was made. Balance
 * (waves, marks, goodwill) and words (name, story) are not in it: they don't change the picture.
 */
export function stillKey(lv: Level): string {
  const look = JSON.stringify([lv.cols, lv.rows, lv.path, lv.path2 ?? null, lv.terrain ?? null, lv.oaks ?? null, lv.barns ?? null, lv.fords ?? null, lv.setPieces ?? null, lv.place]);
  let h = 0x811c9dc5;
  for (let i = 0; i < look.length; i++) h = Math.imul(h ^ look.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}
