// Plan item 55: how far Hollowell has taken a region, as the board draws it. Pure, from the region's own pieces and
// the log, so the stages read the same in every save and replay.
//   0  free of them (or liberated)
//   1  a foothold: a glossy billboard by the landmark
//   2  dug in: the ground glazed cold, a delivery van parked
//   3  owned: the landmark boarded up under a SOLD sign
// Their weight is the Squeeze's own damage (Outlets + 2 x Buyouts) less the Doubt standing against them, so the
// stages fall back as Doubt and stalls push them out.

import { regionMatchesPressureSlot } from '../content/map'
import type { GameEvent, GameState, RegionId, RegionState } from '../engine/types'

export type GripStage = 0 | 1 | 2 | 3

export function gripWeight(r: Pick<RegionState, 'outlets' | 'buyouts' | 'doubt'>): number {
  return r.outlets + 2 * r.buyouts - r.doubt
}

export function gripStage(r: Pick<RegionState, 'outlets' | 'buyouts' | 'doubt' | 'liberated'>): GripStage {
  if (r.liberated) return 0
  const w = gripWeight(r)
  return w <= 0 ? 0 : w <= 1 ? 1 : w <= 3 ? 2 : 3
}

/**
 * Plan item 417: who holds a region, as the land itself shows it: `free` once liberated, `held` once Hollowell has
 * dug in (grip stage 2+), `contested` between.
 */
export type Control = 'held' | 'contested' | 'free'
export function regionControl(r: Pick<RegionState, 'outlets' | 'buyouts' | 'doubt' | 'liberated'>): Control {
  if (r.liberated) return 'free'
  return gripStage(r) >= 2 ? 'held' : 'contested'
}

/**
 * One step from Lost Land: the next Squeeze here would take ground if one more piece arrives (its damage already
 * equals the stalls defending it), so the tile flies a quiet warning flag.
 */
export function atTheEdge(r: Pick<RegionState, 'outlets' | 'buyouts' | 'stalls' | 'liberated'>): boolean {
  if (r.liberated) return false
  const damage = r.outlets + 2 * r.buyouts
  const defence = Object.values(r.stalls).reduce((a, n) => a + (n ?? 0), 0)
  return damage > 0 && damage === defence
}

const ENEMY: ReadonlySet<GameEvent['type']> = new Set(['squeeze', 'expand', 'scout', 'agenda'])

/** The regions the last enemy turn Squeezed (the log's most recent run of enemy events): they wilt until the next. */
export function squeezedLastTurn(state: Pick<GameState, 'log'>): Set<RegionId> {
  const out = new Set<RegionId>()
  let inTurn = false
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i]!
    if (ENEMY.has(e.type)) {
      inTurn = true
      if (e.type === 'squeeze') out.add(e.region)
    } else if (inTurn && e.type === 'action') break
  }
  return out
}

/**
 * Plan item 925: what the Squeeze would do here, in the game's own terms (SPEC 4.7): Damage = Outlets + 2 x Buyouts
 * against Defence = Stalls; Lost Land when Damage is greater, a Stall lost too at Defence + 3, Trust down by the Doubt
 * (at most 2). `when` says whether the Squeeze comes for it this round.
 */
export function squeezeReading(state: GameState, region: RegionId) {
  const r = state.regions[region]
  const damage = r.outlets + 2 * r.buyouts
  const defence = Object.values(r.stalls).reduce((a, n) => a + (n ?? 0), 0)
  const trust = Math.min(r.doubt, 2)
  const when: 'freed' | 'skip' | 'now' | 'next' | 'later' = r.liberated
    ? 'freed'
    : state.squeezeSkip.includes(region)
      ? 'skip'
      : regionMatchesPressureSlot(state, region, 'squeeze')
        ? 'now'
        : regionMatchesPressureSlot(state, region, 'expand')
          ? 'next'
          : 'later'
  const outcome: 'safe' | 'lost' | 'lost-stall' = damage > defence ? (damage >= defence + 3 && defence > 0 ? 'lost-stall' : 'lost') : 'safe'
  const whenText = {
    freed: 'Freed: the Squeeze can’t touch it',
    skip: 'Skips the Squeeze this round',
    now: 'Squeezed at the end of this round',
    next: 'Squeezed next round',
    later: 'Not in the Squeeze yet',
  }[when]
  const what =
    when === 'freed'
      ? null
      : outcome === 'safe'
        ? damage === 0
          ? trust > 0 ? `No damage; Trust −${trust}` : 'Nothing to squeeze with'
          : `Stalls hold${trust > 0 ? `; Trust −${trust}` : ''}`
        : `${when === 'now' ? 'At the round’s end: ' : 'If squeezed: '}1 Lost Land${outcome === 'lost-stall' ? ', a stall lost' : ''}${trust > 0 ? `; Trust −${trust}` : ''}`
  return { damage, defence, trust, when, outcome, whenText, what }
}
