// Plan item 955: Pell's lines.
import { describe, expect, it } from "vitest";
import { fieldSpeaker, moodCue, pellLine } from "../games/hedgerow/src/pellLines";
import { LEVELS } from "../games/hedgerow/src/levels";

describe("hedgerow pell lines (item 955)", () => {
  it("cycles each cue's lines, short enough for his plate", () => {
    for (const cue of ["call", "leak", "wreck"] as const) {
      const seen = new Set(Array.from({ length: 8 }, (_, n) => pellLine(cue, n)));
      expect(seen.size).toBeGreaterThan(2);
      for (const l of seen) expect(l.length).toBeLessThanOrEqual(30);
    }
    expect(pellLine("call", -1)).toBe(pellLine("call", 3));
  });
  it("speaks on a change to gleeful or rattled only", () => {
    expect(moodCue("smug", "gleeful")).toBe("leak");
    expect(moodCue("smug", "rattled")).toBe("wreck");
    expect(moodCue("gleeful", "gleeful")).toBeNull();
    expect(moodCue("rattled", "smug")).toBeNull();
  });
  it("puts the level's own Hollowell speaker at the lectern, else Pell", () => {
    expect(fieldSpeaker(12)).toBe("crisp");
    expect(fieldSpeaker(1)).toBe("pell");
    const all = new Set(LEVELS.map((l) => fieldSpeaker(l.id)));
    expect([...all].every((w) => ["pell", "crisp", "vane"].includes(w))).toBe(true);
    expect(all.size).toBeGreaterThan(1);
  });
});
