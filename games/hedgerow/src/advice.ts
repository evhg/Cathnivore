// Plan item 72: Cath's notebook as her advice card for the round. Pure: from the round's spawns (engine.waveSpawns)
// it picks the threat (a boss first, else the kind with the most total health on the lane) and writes one line on
// what answers it from the level's kit, preferring a tower already on the field.

import { ENEMIES, TOWERS, isBig, towerStats, type EnemyKind, type TowerKind } from "./engine";
import { countersFor, needsUpgrade, traitsOf, type Trait } from "./intro";
import { towerBadges, type Lock } from "./counters";
import { PROPERTIES } from "./fleet";
import { towerRole, type TowerRole } from "./roles";

export interface RoundAdvice {
  kind: EnemyKind;
  /** How many of it the round sends. */
  count: number;
  /** The whole round's size. */
  total: number;
  /** The tower the line names, if any answers it. */
  tower: TowerKind | null;
  /** Cath's one line. */
  line: string;
}

/** What the threat's main trait asks of a tower, as the end of Cath's sentence. */
const NEED: Partial<Record<Trait, string>> = {
  flies: "it reaches the air",
  stealth: "it lets the others see it",
  armour: "it cracks plates",
  wrapped: "it pops the wrap",
  sealed: "it gets through the seal",
  reefer: "it cracks the frost",
  fast: "it catches them on the way past",
  heavy: "it wears heavy plant down",
  boss: "it wears a boss down",
  splits: "it mops up what splits off",
};

export function roundAdvice(
  spawns: ReadonlyArray<{ kind: EnemyKind }>,
  kit: readonly TowerKind[],
  built: readonly TowerKind[],
): RoundAdvice | null {
  if (!spawns.length) return null;
  const tally = new Map<EnemyKind, number>();
  for (const sp of spawns) tally.set(sp.kind, (tally.get(sp.kind) ?? 0) + 1);
  const score = ([k, n]: [EnemyKind, number]) => (isBig(k) ? Infinity : ENEMIES[k].hp * n);
  const [kind, count] = [...tally].sort((a, b) => score(b) - score(a))[0]!;
  const name = ENEMIES[kind].name;
  const traits = traitsOf(kind);
  const trait = traits.find((t) => t !== "slow" && NEED[t]) ?? null;
  const counters = countersFor(kind, kit);
  // A tower on the field that answers it outright beats one that needs an upgrade, which beats building new.
  const onField = counters.filter((t) => built.includes(t));
  const ready = onField.find((t) => !needsUpgrade(kind, t));
  const tower = ready ?? onField[0] ?? counters.find((t) => !needsUpgrade(kind, t)) ?? counters[0] ?? null;
  const why = trait ? NEED[trait]! : "it hits them hard";
  let line: string;
  if (!tower) line = `Nothing in this kit answers the ${name}: slow it where the lane bends and keep Goodwill in hand.`;
  else {
    const tn = TOWERS[tower].name;
    const up = needsUpgrade(kind, tower);
    if (built.includes(tower))
      line = up ? `Upgrade your ${tn} before Go: once upgraded ${why}.` : `Your ${tn} answers the ${name}: ${why}. Another near the gate helps.`;
    // Plan item 228: the line names the round's threat, so it never reads as a generic tip carried over from
    // another level ("Build a Scarecrow: it hits them hard." on a Box Lorry round).
    else line = `Build a ${tn}${up ? " and upgrade it" : ""} for the ${name}: ${why}.${built.length ? "" : " Tap a plot to build."}`;
  }
  return { kind, count, total: spawns.length, tower, line };
}

/** What a lock asks of a tower, to finish "Nothing on your field ...". */
const GAP: Record<Lock, string> = {
  stealth: "sees through hedge-camo",
  airborne: "reaches the air",
  plated: "gets through steel",
  wrapped: "pops the wrap",
  sealed: "gets through the seal",
  reefer: "cracks the frost",
};

/**
 * Plan item 95: when the round brings a lock no tower on the field answers (the ticket's "Can't answer" stamp),
 * Cath's line is about that first: the cheapest tower in the kit that holds its key, or what to do without one.
 * `cost` prices a tower on this field. Null when nothing is missing.
 */
export function gapAdvice(gaps: readonly Lock[], kit: readonly TowerKind[], cost: (k: TowerKind) => number): string | null {
  const lock = gaps[0];
  if (!lock) return null;
  const keys = kit.filter((k) => towerBadges({ kind: k, tier: 1, spec: null }).find((b) => b.prop === lock)?.ok);
  const tower = [...keys].sort((a, b) => cost(a) - cost(b))[0];
  const name = PROPERTIES[lock].name;
  if (!tower) return `Nothing on your field ${GAP[lock]}, and this kit can't: slow the ${name.toLowerCase()} ones and keep Goodwill in hand.`;
  return `Nothing on your field ${GAP[lock]}. Build a ${TOWERS[tower].name} before Go.`;
}

/**
 * Plan item 447: the round's twist outranks every other tip. Before the flood's round (`next`, the wave Go will call)
 * Cath warns of it, counting the towers on its plots that it will wash out; a round ahead, she says to build back
 * from the river. Duck Ponds hold on a flooded plot, so they are neither counted nor warned about. Null otherwise.
 */
export function floodAdvice(
  flood: { wave: number; cells: ReadonlyArray<readonly [number, number]> } | undefined,
  next: number,
  towers: ReadonlyArray<{ kind: TowerKind; col: number; row: number }>,
  kit: readonly TowerKind[],
): string | null {
  if (!flood) return null;
  const pond = kit.includes("pond");
  if (next === flood.wave) {
    const wet = towers.filter((t) => t.kind !== "pond" && flood.cells.some(([c, r]) => c === t.col && r === t.row)).length;
    if (wet) return `The river comes over the ford when you call this round: ${wet === 1 ? "one of your towers" : `${wet} of your towers`} there wash${wet === 1 ? "es" : ""} out. Move ${wet === 1 ? "it" : "them"} back${pond ? ", or plant Duck Ponds there" : ""}.`;
    return `The river floods the ford this round: the vehicles wade through it slowly${pond ? ", and only Duck Ponds hold there" : ""}.`;
  }
  if (next === flood.wave - 1) return "The ford floods next round: build back from the river.";
  return null;
}

/** Plan item 817: the one packet Cath marks on the shelf, and her one-line why. */
export interface BuyTip {
  tower: TowerKind;
  why: string;
}

/**
 * Plan item 817: "Cath suggests": one tower you can afford now, picked from the next round's threat. Her round advice's
 * tower when it's in reach; else the cheapest affordable tower that answers the threat (one not on the field first);
 * else the dearest affordable tower that hits at all, as the strongest buy for the round. Null when nothing is
 * affordable or the round sends nothing.
 */
export function suggestBuy(
  spawns: ReadonlyArray<{ kind: EnemyKind }>,
  kit: readonly TowerKind[],
  built: readonly TowerKind[],
  cost: (k: TowerKind) => number,
  marks: number,
): BuyTip | null {
  const can = kit.filter((k) => cost(k) <= marks);
  if (!can.length) return null;
  const adv = roundAdvice(spawns, kit, built);
  if (!adv) return null;
  const name = ENEMIES[adv.kind].name;
  const trait = traitsOf(adv.kind).find((t) => t !== "slow" && NEED[t]);
  const need = trait ? NEED[trait]! : "it hits them hard";
  if (adv.tower && can.includes(adv.tower) && !needsUpgrade(adv.kind, adv.tower))
    return { tower: adv.tower, why: `For the next round's ${name}: ${need}.` };
  const counters = countersFor(adv.kind, can).filter((k) => !needsUpgrade(adv.kind, k));
  const byCost = (a: TowerKind, b: TowerKind) => cost(a) - cost(b);
  const fresh = counters.filter((k) => !built.includes(k)).sort(byCost);
  const answer = fresh[0] ?? [...counters].sort(byCost)[0];
  if (answer) return { tower: answer, why: `For the next round's ${name}: ${need}, and you can afford it now.` };
  const hitters = can.filter((k) => {
    const s = towerStats({ kind: k, tier: 1, spec: null, fleet: true });
    return s.damage > 0 || s.thorns > 0 || !!s.piles;
  });
  const best = [...hitters].sort((a, b) => cost(b) - cost(a))[0];
  if (best) return { tower: best, why: `The strongest tower you can afford for the next round's ${name}.` };
  // Nothing in reach hits: the most useful of what is (a slow before a boost before an earner), so a pick still
  // shows whenever a packet is affordable.
  const ROLE_WHY: Partial<Record<TowerRole, string>> = {
    slow: `it slows the next round's ${name}, so your towers land more hits`,
    boost: `it lifts the towers beside it for the next round's ${name}`,
    income: `it earns Marks toward a tower for the next round's ${name}`,
  };
  const ORDER: TowerRole[] = ["slow", "boost", "income"];
  const rest = [...can].sort((a, b) => ORDER.indexOf(towerRole(a)) - ORDER.indexOf(towerRole(b)) || cost(a) - cost(b));
  const pick = rest[0]!;
  const why = ROLE_WHY[towerRole(pick)] ?? `it's in reach for the next round's ${name}`;
  return { tower: pick, why: `${why[0]!.toUpperCase()}${why.slice(1)}.` };
}
