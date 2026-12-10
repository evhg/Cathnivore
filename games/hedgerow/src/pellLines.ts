// Plan item 955: Pell's lines on the field, on his glossy plate: the round call, a convoy leaking past the farm (his
// gain) and one wrecked (his loss). Pure, unit-tested in tests/hedgerow-pell-lines.test.ts.

import { ACTS_1_TO_5 } from "./story/acts1to5";
import { ACTS_6_TO_10 } from "./story/acts6to10";

export type PellCue = "call" | "leak" | "wreck";

const LINES: Record<PellCue, readonly string[]> = {
  call: ["Right on schedule.", "Clear the road, please.", "Deliveries are a public good.", "Efficiency, everyone."],
  leak: ["That's shareholder value.", "Another happy customer.", "Lovely. Invoice them.", "Growth, you see."],
  wreck: ["We'll write that off.", "Most unhelpful.", "My lawyers will be in touch.", "A temporary setback."],
};

/** The n-th line for a cue (cycling). */
export function pellLine(cue: PellCue, n: number): string {
  const set = LINES[cue];
  return set[((n % set.length) + set.length) % set.length]!;
}

/** Which cue a change of the rep's mood is, if any: gleeful after leaks, rattled after wrecks. */
export function moodCue(was: string, now: string): PellCue | null {
  if (now === was) return null;
  return now === "gleeful" ? "leak" : now === "rattled" ? "wreck" : null;
}

/** Hollowell's people who can stand at the lectern. */
export type CorpSpeaker = "pell" | "crisp" | "vane";
const CORP = new Set<string>(["pell", "crisp", "vane"]);
const SCRIPT = { ...ACTS_1_TO_5, ...ACTS_6_TO_10 };

/** Who stands for Hollowell on a level's field: the one who speaks for them in its story beat (Crisp on Cheap Eggs),
 *  the first of them before it, else Pell. */
export function fieldSpeaker(levelId: number): CorpSpeaker {
  const beat = SCRIPT[levelId];
  const who = beat ? [...beat.before, ...beat.after].map((l) => l.who).find((w) => CORP.has(w)) : undefined;
  return (who as CorpSpeaker | undefined) ?? "pell";
}
