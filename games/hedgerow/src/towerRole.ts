import { TOWERS, type TowerKind } from "./engine";

/**
 * Plan item 926: what a tower does, read from its stats, so the field can show it at a glance: it earns Marks, slows
 * the lane, hits an area, or shoots one target. Earning wins over the rest (a Stall also cheers), then slowing.
 */
export type TowerRole = "earn" | "slow" | "splash" | "shoot";

export function towerRole(kind: TowerKind): TowerRole {
  const t = TOWERS[kind] as { income?: readonly number[]; slow?: readonly number[]; splash?: number };
  if (t.income?.some((n) => n > 0)) return "earn";
  if (t.slow?.some((n) => n < 1)) return "slow";
  if ((t.splash ?? 0) > 0) return "splash";
  return "shoot";
}

/** Plan item 926: each role's base colour on the field (dark rim, lit top): red, blue, purple and gold, 30+ degrees apart. */
export const ROLE_BASE: Record<TowerRole, { rim: string; top: string }> = {
  shoot: { rim: "#7e3424", top: "#b8563c" },
  slow: { rim: "#24506a", top: "#3f7fa3" },
  splash: { rim: "#4d3473", top: "#7b58a8" },
  earn: { rim: "#7a5c1c", top: "#b8902e" },
};
