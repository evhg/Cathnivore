import type { EnemyKind } from "./engine";

/**
 * Plan item 952: a boss is announced as Hollowell's own product launch: a glossy name card under the brand's band, its
 * kicker (what kind of heavy it is) and one line of corporate PR, smooth and a little sinister. Pure, so the lines are
 * tested and the card reads the same in 2D and 3D.
 */
export const BOSS_PR: Partial<Record<EnemyKind, { kicker: string; pr: string }>> = {
  boss: { kicker: "Hollowell Acquisitions", pr: "“We don’t buy farms. We acquire futures.”" },
  convoy: { kicker: "Crisp Transit · a Hollowell company", pr: "“Lower prices. Fewer neighbours.”" },
  blimp: { kicker: "Hollowell Brand", pr: "“Look up. We’re everywhere you look.”" },
  megadozer: { kicker: "Hollowell Heavy", pr: "“Clearing the way for tomorrow.”" },
  ship: { kicker: "Hollowell Logistics", pr: "“If it floats, it ships. If it ships, it’s ours.”" },
  swarm: { kicker: "Hollowell Legal", pr: "“We’d like a word. Several, in fact.”" },
  bus: { kicker: "Pell for Marrow", pr: "“A fresh start for every village we own.”" },
  director: { kicker: "Hollowell Board", pr: "“A personal visit, at no extra cost.”" },
  board: { kicker: "Hollowell Board", pr: "“The quarter must close strong.”" },
  hollowcandor: { kicker: "Hollowell × Candor", pr: "“Two trusted names. One for you.”" },
  candor: { kicker: "Candor", pr: "“Honest prices, honestly priced.”" },
  clinic: { kicker: "Vane Health · a Hollowell company", pr: "“Wellness, delivered to your gate.”" },
};

/** The card's three lines for a boss; any big vehicle without its own line is 'Hollowell Heavy'. */
export function bossCard(kind: EnemyKind, name: string): { kicker: string; name: string; pr: string } {
  const c = BOSS_PR[kind];
  return { kicker: c?.kicker ?? "Hollowell Heavy", name, pr: c?.pr ?? "“Nothing personal. Just growth.”" };
}
