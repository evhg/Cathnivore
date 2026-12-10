// Plan item 955: Pell's lines.
import { describe, expect, it } from "vitest";
import { moodCue, pellLine } from "../games/hedgerow/src/pellLines";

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
});
