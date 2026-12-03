import { describe, expect, it } from "vitest";
import { TOWERS, newGame, waveSpawns, type TowerKind } from "../games/hedgerow/src/engine";
import { suggestBuy } from "../games/hedgerow/src/advice";
import { LEVELS } from "../games/hedgerow/src/levels";

// Plan item 817: "Cath suggests": exactly one affordable tower from the level's kit whenever one is affordable, none
// when nothing is, with a one-line why naming the next round's threat.
describe("Hedgerow shop suggestion", () => {
  const cost = (k: TowerKind) => TOWERS[k].cost;
  it("picks one affordable tower from the kit on every round of every level, and none when broke", () => {
    for (const lv of LEVELS) {
      const game = newGame(lv);
      const cheapest = Math.min(...lv.towers.map(cost));
      lv.waves.forEach((groups, w) => {
        const spawns = waveSpawns(game, groups, w + 1);
        const at = `level ${lv.id} round ${w + 1}`;
        expect(suggestBuy(spawns, lv.towers, [], cost, cheapest - 1), at).toBeNull();
        for (const marks of [cheapest, cheapest * 3, 100000]) {
          const tip = suggestBuy(spawns, lv.towers, [], cost, marks);
          // whenever a packet is affordable there is exactly one pick
          expect(tip, at).not.toBeNull();
          if (!tip) continue;
          expect(lv.towers, at).toContain(tip.tower);
          expect(cost(tip.tower), at).toBeLessThanOrEqual(marks);
          expect(tip.why, at).toMatch(/next round/);
        }
        // with a full purse there is always a pick (some tower in every kit hits)
        expect(suggestBuy(spawns, lv.towers, [], cost, 100000), at).not.toBeNull();
      });
    }
  });
});
