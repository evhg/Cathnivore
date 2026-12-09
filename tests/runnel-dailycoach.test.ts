import { describe, expect, it } from "vitest";
import { computeFlow, dailyPuzzle, neighbourTable, rotateCell } from "../games/runnel/src/engine";
import { COACH_DONE, COACH_STEPS, coachWanted, frontierTile, pinTile, turnDone } from "../games/runnel/src/dailycoach";

// Plan item 934: the daily's first-day coach.
describe("runnel daily coach", () => {
  const base = { version: 1 as const, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true };

  it("runs only for a fresh board before any daily is solved", () => {
    expect(coachWanted(base, 0, false)).toBe(true);
    expect(coachWanted({ ...base, dailyCoach: true }, 0, false)).toBe(false);
    expect(coachWanted({ ...base, results: { "2026-12-01": { number: 66, timeMs: 1, taps: 1, par: 1 } } }, 0, false)).toBe(false);
    expect(coachWanted(base, 3, false)).toBe(false);
  });

  it("gives every step its own line", () => {
    const lines = [...COACH_STEPS, COACH_DONE].map((s) => s.ask);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.join(" ")).not.toContain("You know the drill");
  });

  // (sixty days running: every weekday's board, sluices, reservoirs, bridges)
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10));
  it("rings a tile on every day's board, and turning it right lets the water on", () => {
    for (const day of days) {
      const p = dailyPuzzle(day);
      const t = frontierTile(p.cells);
      expect(t).toBeGreaterThanOrEqual(0);
      const wet = computeFlow(p.cells).wet;
      const nb = neighbourTable(p.cells);
      expect(p.cells[t]!.kind === "spring" || [...wet].some((w) => nb[w]!.includes(t))).toBe(true);
      expect(turnDone(p.cells, t)).toBe(false);
      for (let i = 0; i < 6 && !turnDone(p.cells, t); i++) rotateCell(p.cells, t);
      expect(turnDone(p.cells, t), `tile ${t} on ${day}`).toBe(true);
      expect(pinTile(p.cells, t)).toBe(t);
    }
  });
});
