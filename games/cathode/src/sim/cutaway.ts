// Plan item 948: the takedown cutaway's rules, pure. On a takedown's lethal blow the camera cuts from her eyes to a
// low three-quarter view of Cath herself (her title model, baked in the finisher's pose, render/heldfigure.ts) standing
// over him as he goes down, holds, and eases back to first person. Input stays locked until the camera is home.
//
// Setting (Settings → Cutaways): every takedown, the first of each job only, or none. Reduced motion cuts both
// ways and holds the lens still (no creep).

export type CutawaySetting = "on" | "first" | "off";

/**
 * Her held pose on camera (render/frontcath.ts): the blunt finishers' follow-through, a pistol's aim, the choke;
 * `class` is her class's own stance, for the finale frame over the case's last named target.
 */
export type CutPose = "td-strike" | "td-shot" | "td-choke" | "class";

/** The pose for a takedown's kind (sim/takedown.ts `Variant.kind`); a blunt follow-through when unknown. */
export function cutPose(kind: "blunt" | "shot" | "choke" | undefined): CutPose {
  return kind === "shot" ? "td-shot" : kind === "choke" ? "td-choke" : "td-strike";
}

export const CUTAWAY = {
  /** Real ms on her before the camera heads home. */
  holdMs: 1150,
  /** Real ms easing back to first person (a cut under reduced motion). */
  easeMs: 250,
  /** The lens: metres in front of her and to her side, its height, and the field of view. */
  frontM: 1.9,
  sideM: 1.8,
  lensUpM: 0.75,
  lookUpM: 1.05,
  fov: 50,
  /** How far the lens creeps in toward her over the hold (metres; none under reduced motion). */
  creepM: 0.18,
  /** The case's last named target down: the held frame on her while her line plays (real ms, before the ease home). */
  finaleHoldMs: 2000,
} as const;

/** The whole cutaway, real ms (the plan's 1.2-1.8 s). */
export const cutawayMs = (holdMs: number = CUTAWAY.holdMs): number => holdMs + CUTAWAY.easeMs;

/** Whether this takedown gets a cutaway: `shownThisJob` is how many have played since the job began. */
export function wantCutaway(setting: CutawaySetting, shownThisJob: number): boolean {
  if (setting === "off") return false;
  if (setting === "first") return shownThisJob === 0;
  return true;
}

/**
 * Where the camera is in the cutaway at real ms `t`: `k` 0 on her, 1 home (first person); `creep` 0..1 of the
 * lens's push in; `done` once it has handed back.
 */
export function cutawayPhase(t: number, reduced: boolean, holdMs: number = CUTAWAY.holdMs): { k: number; creep: number; done: boolean } {
  const total = cutawayMs(holdMs);
  if (t >= total) return { k: 1, creep: 1, done: true };
  const out = t - holdMs;
  const k = out <= 0 ? 0 : reduced ? 1 : smooth(out / CUTAWAY.easeMs);
  const creep = reduced ? 0 : smooth(Math.min(1, t / holdMs));
  return { k, creep, done: false };
}

function smooth(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Which side of her the lens stands on: +1 her left, -1 her right. `clear` gives the free distance from her chest
 * toward each lens (null for none in the way); a side whose line is blocked short of the lens loses. Ties go to
 * the side away from the brighter light (`light`, 0..1 at each lens; a lamp's column washed the left lens out),
 * then her left.
 */
export function cutawaySide(need: number, clear: { left: number | null; right: number | null }, light: { left: number; right: number } = { left: 0, right: 0 }): 1 | -1 {
  const ok = (d: number | null) => d === null || d >= need;
  const l = ok(clear.left);
  const r = ok(clear.right);
  if (l !== r) return l ? 1 : -1;
  if (!l) return (clear.left ?? 0) >= (clear.right ?? 0) ? 1 : -1;
  return light.left > light.right + 0.15 ? -1 : 1;
}
