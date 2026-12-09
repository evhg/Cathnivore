import type { CathExpression } from "../../../shared/cath/cath";

/** What her face reads from the field this frame (item 761). */
export interface FaceCue {
  /** She's knocked down. */
  down: boolean;
  /** The 2D renderer's mood (render.ts heroMood): "cheer" after a clean round or a cast, "worried" after a leak. */
  mood: string | null;
  /** Goodwill at a third or less during a round. */
  lowGoodwill: boolean;
  /** A boss (a big enemy) is on the field. */
  boss: boolean;
  /** The tail of a no-leak round's cheer: she winks at the player. */
  perfect?: boolean;
  /** Plan item 910: she's casting her ability (Rally, Neighbours, a pie): her jaw set. */
  cast?: boolean;
}

/**
 * Item 761: her face on the field and on the HUD portrait. VISION's bible makes the warm smirk her default; at 40-60 px
 * the old default, "determined", read as a scowl. Trouble first (down, a leak, goodwill low), then a cheer, then a
 * boss's set jaw, else the smirk.
 */
export function fieldFace(c: FaceCue): CathExpression {
  if (c.down || c.mood === "worried" || c.lowGoodwill) return "worried";
  if (c.cast) return "determined";
  if (c.mood === "cheer") return c.perfect ? "wink" : "delighted";
  if (c.boss) return "determined";
  return "smirk";
}
