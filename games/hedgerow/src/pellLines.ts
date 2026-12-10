// Plan item 955: Pell's lines on the field, on his glossy plate: the round call, a convoy leaking past the farm (his
// gain) and one wrecked (his loss). Pure, unit-tested in tests/hedgerow-pell-lines.test.ts.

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
