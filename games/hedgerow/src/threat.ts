// Plan item 782: Coming up's threat bar. A round's weight (its vehicles' health on the lane, every fleet layer
// counted) against what the field can put into it: each damaging tower's damage per second, times the seconds the
// round spends in its reach (the share of the lane it covers over the round's crossing, plus the spawn spread).
// A rough, honest gauge, not a simulation: "ok" has room to spare, "tight" is close, "over" will likely leak.
import { ENEMIES, hasTwist, isFleet, pathLength, pointAt, spawnHp, towerStats, waveSpawns, type EnemyKind, type Game, type Level } from "./engine";
import { RUNGS, fvOf } from "./fleet";

export type ThreatLevel = "ok" | "tight" | "over";

export interface RoundThreat {
  /** The round's total health on the lane. */
  hp: number;
  /** The damage the field can deal it while it crosses. */
  capacity: number;
  /** hp / capacity (Infinity with nothing that damages). */
  ratio: number;
  level: ThreatLevel;
}

/** Ratios at or under these read as ok / tight; above tight is over. */
export const THREAT_OK = 0.6;
export const THREAT_TIGHT = 1;
/**
 * Calibrated against the competent bot (2026-11-30, levels 5/12/27/34/40): the raw towers-only figure missed Cath,
 * slows, abilities and retargeting, so clean rounds read 0.6-2.5 and the leaking ones 1.9-2.6. Doubling the field's
 * reach puts most clean rounds at ok or tight and the leaks at the tight/over line (logged in BALANCE.md).
 */
export const FIELD_REACH = 2;

export function threatLevel(ratio: number): ThreatLevel {
  return ratio <= THREAT_OK ? "ok" : ratio <= THREAT_TIGHT ? "tight" : "over";
}

function speedFor(game: Game, kind: EnemyKind): number {
  let v = (isFleet(game.level) ? RUNGS[kind]?.speed : undefined) ?? ENEMIES[kind].speed;
  if (hasTwist(game.level, "night") && !isFleet(game.level)) v *= 1.1;
  if (hasTwist(game.level, "rain")) v *= 0.85;
  if (hasTwist(game.level, "fast")) v *= 1.25;
  if (hasTwist(game.level, "wind") && ENEMIES[kind].flying) v *= 1.3;
  return v;
}

/** The share of a lane (0-1) within `range` cells of a tower's plot centre, sampled every quarter cell. */
export function laneCover(path: Level["path"], col: number, row: number, range: number): number {
  const len = pathLength(path);
  if (len <= 0) return 0;
  let hit = 0;
  let n = 0;
  for (let d = 0; d <= len; d += 0.25, n++) {
    const p = pointAt(path, d);
    if (Math.hypot(p.x - col, p.y - row) <= range) hit++;
  }
  return n ? hit / n : 0;
}

/** Round `wave` (0-based) against the field as it stands. */
export function roundThreat(game: Game, wave: number): RoundThreat {
  const groups = game.level.waves[wave] ?? [];
  // (waveSpawns numbers the round from 1, as sendWave does)
  const spawns = groups.length ? waveSpawns(game, groups, wave + 1) : [];
  const fleet = isFleet(game.level);
  let hp = 0;
  let weighted = 0;
  let span = 0;
  for (const s of spawns) {
    const h = fleet ? fvOf(s.kind, s.pm ?? 0) * spawnHp(game, s.kind, 0) : spawnHp(game, s.kind, s.pm ?? 0);
    hp += h;
    weighted += h * speedFor(game, s.kind);
    span = Math.max(span, s.at);
  }
  const speed = hp > 0 ? weighted / hp : 1;
  const len = pathLength(game.level.path);
  const crossing = len / Math.max(0.1, speed);
  let capacity = 0;
  for (const t of game.towers) {
    const st = towerStats(t);
    if (st.damage <= 0) continue;
    const dps = (st.damage * Math.max(1, st.pierce ?? 1) * (st.splash > 0 ? 1.5 : 1)) / Math.max(0.05, st.cooldown);
    const cover = laneCover(game.level.path, t.col, t.row, st.range);
    capacity += FIELD_REACH * dps * cover * (crossing + span);
  }
  const ratio = hp <= 0 ? 0 : capacity > 0 ? hp / capacity : Infinity;
  return { hp: Math.round(hp), capacity: Math.round(capacity), ratio, level: threatLevel(ratio) };
}
