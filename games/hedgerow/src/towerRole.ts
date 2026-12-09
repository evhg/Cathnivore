import type { TowerKind } from "./engine";
import { towerRole as rackRole, type TowerRole as RackRole } from "./roles";

/**
 * Plan item 926: what a tower does, so the field can show it at a glance: it shoots one target, slows the lane, hits an
 * area, earns Marks or boosts its neighbours. The same reading as the rack's role words and bands (`roles.ts`, plan
 * items 31 and 515), so a Duck Pond the rack calls 'Splash' stands on a splash base in 2D and 3D.
 */
export type TowerRole = "earn" | "slow" | "splash" | "shoot" | "boost";

const NAME: Record<RackRole, TowerRole> = { shot: "shoot", income: "earn", slow: "slow", splash: "splash", boost: "boost" };

export function towerRole(kind: TowerKind): TowerRole {
  return NAME[rackRole(kind)];
}

/** Plan item 926: each role's base colour on the field (dark rim, lit top): red, blue, purple, gold and rose, 30+
 *  degrees of hue apart. */
export const ROLE_BASE: Record<TowerRole, { rim: string; top: string }> = {
  shoot: { rim: "#7e3424", top: "#b8563c" },
  slow: { rim: "#24506a", top: "#3f7fa3" },
  splash: { rim: "#4d3473", top: "#7b58a8" },
  earn: { rim: "#7a5c1c", top: "#b8902e" },
  boost: { rim: "#7a2d5a", top: "#b65a8e" },
};
