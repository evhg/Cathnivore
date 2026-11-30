import { describe, expect, it } from "vitest";
import { bookRound, isPlot, laneCellsOf, newGame, place, towerAllowed, towerStats } from "../games/hedgerow/src/engine";
import { LEVELS } from "../games/hedgerow/src/levels";
import { laneCover, roundThreat, threatLevel } from "../games/hedgerow/src/threat";

// Plan item 782: Coming up's threat bar weighs a round's health on the lane against the damage the field can deal it.
const l27 = LEVELS.find((l) => l.id === 27)!;
/** Round 16 as the player reads it (l27 is a Fleet level: its Round Book numbers the rounds). */
const R16 = l27.waves.findIndex((_, w) => bookRound(l27, w + 1) === 16);

/** Plots next to the lane, in reading order. */
function lanePlots(level = l27): Array<[number, number]> {
  const lane = laneCellsOf(level);
  const out: Array<[number, number]> = [];
  for (let r = 0; r < level.rows; r++)
    for (let c = 0; c < level.cols; c++)
      if (isPlot(level, c, r) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => lane.has(`${c + dc!},${r + dr!}`))) out.push([c, r]);
  return out;
}

describe("Hedgerow round threat", () => {
  it("reads ok, tight and over at the right ratios", () => {
    expect(threatLevel(0.3)).toBe("ok");
    expect(threatLevel(0.6)).toBe("ok");
    expect(threatLevel(0.9)).toBe("tight");
    expect(threatLevel(1.4)).toBe("over");
    expect(threatLevel(Infinity)).toBe("over");
  });

  it("an empty field is over for l27 round 16, and towers bring the ratio down", () => {
    expect(R16).toBe(2);
    const g = newGame(l27);
    g.marks = 1e6;
    const empty = roundThreat(g, R16);
    expect(empty.hp).toBeGreaterThan(0);
    expect(empty.capacity).toBe(0);
    expect(empty.level).toBe("over");
    const kind = l27.towers.find((k) => towerAllowed(l27, k) && towerStats({ kind: k, tier: 1 }).damage > 0)!;
    let last = Infinity;
    let built = 0;
    for (const [c, r] of lanePlots()) {
      if (built >= 4) break;
      if (!place(g, kind, c, r).ok) continue;
      built++;
      const t = roundThreat(g, R16);
      expect(t.ratio).toBeLessThan(last);
      expect(t.level).toBe(threatLevel(t.hp / t.capacity));
      last = t.ratio;
    }
    expect(built).toBe(4);
  });

  it("covers the lane a tower reaches", () => {
    const path = l27.path;
    // a huge range covers it all; nothing covers nothing
    expect(laneCover(path, 2, 2, 100)).toBe(1);
    expect(laneCover(path, 2, 2, 0)).toBe(0);
    const part = laneCover(path, path[0]![0], path[0]![1], 1.5);
    expect(part).toBeGreaterThan(0);
    expect(part).toBeLessThan(1);
  });
});
