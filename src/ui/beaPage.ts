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
  /** How many rounds the board spans: the game's length (plan item 903: a column per round, chalked or to come). */
  rounds: number
  goods: number
  caption: string
  /** Plan item 964: the win line, as the regions liberated now (the race's goal lane) and how many the game needs. */
  freed: RegionId[]
  goal: number
  /** Plan item 964: Hollowell's threat lane, the rounds in which a field was lost. */
  lostRounds: number[]
}

const GOODS_MAX = 6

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
    rounds: Math.max(points.length - 1, state.round + state.pressureDeck.length),
    goods,
    caption: beaCaption(points, stamps, !!state.result?.won),
    freed: (Object.keys(state.regions) as RegionId[]).filter((r) => state.regions[r].liberated),
    goal: state.config.winCondition?.regionsRequired ?? 5,
    lostRounds: points.filter((p, i) => i > 0 && p.land < points[i - 1]!.land).map((p) => p.round),
  }
}

/** Plan item 964: the slate's race, in its viewBox units (200 wide, `h` tall). */
export interface BeaRace {
  /** x of a round's end (round 0 is the opening, at the track's left; `rounds` its finish) */
  x: (round: number) => number
  /** y of a count, from the loss line (0) up to the model's top */
  y: (value: number) => number
  /** the chart's top and its loss line (a count of 0 loses the game) */
  top: number
  zero: number
  /** the goal lane's and Hollowell's lane's centre lines */
  goalY: number
  laneY: number
  /** the rounds' numbers' row, on a tall slate only */
  numbersY: number | null
  /** each line's marker, where its newest count stands; spread apart when the two would overlap */
  markers: { line: 'trust' | 'land'; x: number; y: number; value: number }[]
  /** each line's faint projection: its pace so far carried on to the finish, or to the loss line if it gets there first */
  projection: { line: 'trust' | 'land'; x1: number; y1: number; x2: number; y2: number; fails: boolean }[]
  /** Hollowell's marker on its lane: the round now in play (it reaches the finish as the deck runs out) */
  hollowellX: number
}

export const RACE_W = 200
export const RACE_XL = 28
export const RACE_XR = 186
const MARKER_GAP = 9

export function beaRace(m: BeaPageModel, h: number): BeaRace {
  const goalY = 9
  // (a tall slate, round 1's, keeps a row under Hollowell's lane for the rounds' numbers)
  const laneY = h >= 96 ? h - 16 : h - 8
  const top = 26
  const zero = laneY - 11
  const n = Math.max(1, m.rounds)
  const x = (r: number) => RACE_XL + (Math.max(0, Math.min(n, r)) / n) * (RACE_XR - RACE_XL)
  const y = (v: number) => zero - (Math.max(0, v) / Math.max(1, m.top)) * (zero - top)
  const last = m.points.at(-1)!
  const first = m.points[0]!
  const played = m.points.length - 1
  const lines = ['trust', 'land'] as const
  const markers = lines.map((line) => ({ line, x: x(last.round), y: y(last[line]), value: last[line] }))
  const [a, b] = markers as [(typeof markers)[0], (typeof markers)[0]]
  if (Math.abs(a.y - b.y) < MARKER_GAP) {
    const mid = (a.y + b.y) / 2
    // Trust sits above when it is the higher count (or level), so the markers keep the lines' order
    const up = a.value >= b.value ? a : b
    const down = up === a ? b : a
    up.y = mid - MARKER_GAP / 2
    down.y = mid + MARKER_GAP / 2
    // (kept clear of the goal lane above and Hollowell's lane below)
    if (up.y < top - 2) {
      up.y = top - 2
      down.y = up.y + MARKER_GAP
    }
    if (down.y > zero + 2) {
      down.y = zero + 2
      up.y = down.y - MARKER_GAP
    }
  }
  const projection = lines.map((line) => {
    const v = last[line]
    // the pace so far (none yet in round 1: the line as it stands, carried to the finish)
    const pace = played > 0 ? (v - first[line]) / played : 0
    const left = Math.max(0, n - last.round)
    let end = last.round + left
    let to = v + pace * left
    let fails = false
    if (to <= 0 && pace < 0) {
      end = last.round + v / -pace
      to = 0
      fails = true
    }
    return { line, x1: x(last.round), y1: y(v), x2: x(end), y2: y(Math.min(m.top, to)), fails }
  })
  return { x, y, top, zero, goalY, laneY, numbersY: h >= 96 ? h - 5 : null, markers, projection, hollowellX: x(Math.min(n, played)) }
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
  if (!last || !prev) return "Round 1, chalk ready. I'll tally how we do, Mum!"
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
