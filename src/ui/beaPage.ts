import { REGIONS } from '../content/map'
import type { GameState, RegionId } from '../engine/types'
import { replayRounds } from './endSummary'

// Plan item 889: Bea's crayon page at the foot of the ledger, filled in as the game runs. A Trust and a Land line
// with a point per round's end, a doodle stamp on the round a region was liberated, the stall's goods (one per Stall
// the producers hold on the map) and one caption a round in Bea's voice. The engine keeps no per-round history, so it
// is replayed from the seed (endSummary's replay), once a round, not once a move.

export interface BeaPoint {
  round: number
  trust: number
  /** Land left in the pool (what the HUD's LAND reads), so both lines falling is the bad news. */
  land: number
}

export interface BeaStamp {
  round: number
  region: RegionId
}

export interface BeaPageModel {
  points: BeaPoint[]
  stamps: BeaStamp[]
  /** Highest value either line can reach (the chart's top). */
  top: number
  /** How many rounds the chart spans: the rounds played plus one, at least six, at most the game's length. */
  rounds: number
  goods: number
  caption: string
}

const GOODS_MAX = 6
/** The chart spans the rounds played plus one, at least six, so the first rounds aren't crammed into a corner. */
const SPAN_MIN = 6

export function beaPage(state: GameState, seed: number): BeaPageModel {
  const { rounds, events, pool, trustStart } = replayRounds(state, seed)
  const points = rounds.map((p) => ({
    round: p.round,
    trust: p.trust,
    land: pool - p.lostLand,
  }))
  const stamps: BeaStamp[] = []
  for (const t of events) if (t.event.type === 'liberated' && !stamps.some((s) => s.region === (t.event as { region: RegionId }).region)) stamps.push({ round: t.round, region: t.event.region })
  const goods = beaGoods(state)
  const top = Math.max(trustStart, pool, ...points.map((p) => Math.max(p.trust, p.land)))
  return {
    points,
    stamps,
    top,
    rounds: Math.min(Math.max(SPAN_MIN, points.length), Math.max(state.round + state.pressureDeck.length, points.length - 1)),
    goods,
    caption: beaCaption(points, stamps, !!state.result?.won),
  }
}

/** The stall's goods: one per Stall the producers hold on the map, up to six (read live, every move). */
export function beaGoods(state: GameState): number {
  return Math.min(
    GOODS_MAX,
    Object.values(state.regions).reduce((n, r) => n + Object.values(r.stalls).reduce<number>((a, c) => a + (c ?? 0), 0), 0),
  )
}

/** One line a round, in Bea's voice: what the newest round did to the page. */
export function beaCaption(points: BeaPoint[], stamps: BeaStamp[], won = false): string {
  const last = points.at(-1)
  const prev = points.at(-2)
  if (!last || !prev) return "Round 1. I'm drawing how we do, Mum!"
  const r = last.round
  if (won) return `We won! I drew the whole town smiling.`
  const freed = stamps.filter((s) => s.round === r)
  if (freed.length) return `Round ${r}: ${REGIONS[freed[0]!.region].name} is ours again! It gets a star.`
  const lost = prev.land - last.land
  const dt = last.trust - prev.trust
  if (lost > 0) return `Round ${r}: Hollowell took ${lost === 1 ? 'a field' : `${lost} fields`}. I drew a cross.`
  if (dt < 0) return `Round ${r}: Trust slipped ${-dt}. We'll win them back.`
  if (dt > 0) return `Round ${r}: the town likes us more. Trust went up!`
  return `Round ${r}: a steady round. Nothing slipped!`
}
