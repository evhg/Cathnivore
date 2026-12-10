import { AGENDA_CARDS_BY_ID } from '../content/agenda'
import { REGIONS } from '../content/map'
import type { CathExpression } from '../../shared/cath/cath'
import type { Faction, GameEvent, ProducerId, RegionId, RegionState } from '../engine/types'

// Plan item 11: the conglomerates as characters. Every enemy-turn step is played by the face behind it —
// Graham Pell for Hollowell (Outlets, Buyouts, Squeeze), Octavia Vane for Candor (Doubt, Trust) — with a
// one-line bark, and Cath answers the turn's last word. Barks are picked deterministically from the step's
// own facts (its region and its place in the turn), so a replay of the same turn says the same thing.

export type Exec = 'pell' | 'vane'
/** The three faces each executive pulls: pleased with himself, triumphant, and rattled. */
export type ExecMood = 'smug' | 'gloat' | 'rattled'

export const EXECS: Record<Exec, { name: string; title: string; faction: Faction }> = {
  pell: { name: 'Graham Pell', title: 'Chief Executive, Hollowell', faction: 'hollowell' },
  vane: { name: 'Octavia Vane', title: 'Public Understanding, Candor', faction: 'candor' },
}

/** How a mood is drawn on the shared figure rig. */
export const MOOD_EXPRESSION: Record<ExecMood, CathExpression> = {
  smug: 'wink',
  gloat: 'delighted',
  rattled: 'worried',
}

const BARKS: Record<Exec, Record<ExecMood, readonly string[]>> = {
  pell: {
    smug: [
      'Convenience is a kind of love, {region}.',
      'Another little shop for {region}. You’re welcome.',
      'We’re not closing anyone down. We’re opening up choice.',
      'Lovely spot, {region}. Lovelier with a car park.',
    ],
    gloat: [
      'Sold. They always sell.',
      'Everyone has a price, and ours is lower.',
      '{region} is under new management.',
    ],
    rattled: [
      'A minor regional setback.',
      'We’ll have our people look at {region}.',
      'Nobody tell the shareholders about {region}.',
    ],
  },
  vane: {
    smug: [
      'Just asking questions about {region}.',
      'Some people are saying things. We are some people.',
      'Our survey of {region} found it would rather not know.',
      'We only want what’s best for {region}. We decide what that is.',
    ],
    gloat: [
      'Trust is a renewable resource. For us.',
      'The story writes itself. We just hold the pen.',
      '{region} has heard enough. From you.',
    ],
    rattled: [
      'We are reviewing our messaging.',
      'That’s not the narrative we circulated.',
      'No comment on {region} at this time.',
    ],
  },
}

/** Cath's answer to the turn's last bark, by who spoke it. */
const REPLIES: Record<Exec, readonly string[]> = {
  pell: [
    'Every stall we open is one he can’t buy.',
    'He sells cheap. We sell true. Keep going.',
    'Graham counts tills. We count neighbours.',
  ],
  vane: [
    'Doubt’s cheap. Rebut it with the real thing.',
    'Octavia talks. The market answers.',
    'She writes the story; we’ve got the receipts.',
  ],
}

export interface BoardroomBeat {
  exec: Exec
  mood: ExecMood
  bark: string
  /** The card or piece this step plays, named, for the flipping card. */
  card: string
}

/** Who plays a step: Doubt and Candor's Agenda cards are Vane's; Outlets, Buyouts and Squeeze are Pell's. */
export function execFor(event: GameEvent): Exec | undefined {
  switch (event.type) {
    case 'agenda':
      return AGENDA_CARDS_BY_ID.get(event.cardId)?.faction === 'candor' ? 'vane' : 'pell'
    case 'scout':
      return event.doubtAdded ? 'vane' : 'pell'
    case 'expand':
      return event.piece === 'doubt' ? 'vane' : 'pell'
    case 'squeeze':
      return event.trustLoss > 0 && !event.lostLand && !event.stallRemoved ? 'vane' : 'pell'
    case 'liberated':
      return 'pell'
    case 'riftSplit':
      return event.faction === 'candor' ? 'vane' : 'pell'
    default:
      return undefined
  }
}

function moodFor(event: GameEvent): ExecMood {
  switch (event.type) {
    case 'squeeze':
      return event.lostLand || event.stallRemoved || event.trustLoss > 0 ? 'gloat' : 'rattled'
    case 'liberated':
    case 'riftSplit':
      return 'rattled'
    default:
      return 'smug'
  }
}

function cardFor(event: GameEvent): string {
  switch (event.type) {
    case 'agenda':
      return AGENDA_CARDS_BY_ID.get(event.cardId)?.headline ?? 'Agenda'
    case 'scout':
      return event.doubtAdded ? 'Scout: Outlet and Doubt' : 'Scout: Outlet'
    case 'expand':
      return `Expand: ${event.piece === 'outlet' ? 'Outlet' : event.piece === 'buyout' ? 'Buyout' : 'Doubt'}`
    case 'squeeze':
      return 'Squeeze'
    case 'liberated':
      return 'Liberated'
    case 'riftSplit':
      return 'The Split'
    default:
      return ''
  }
}

/** A small stable hash of a string, for picking lines. */
function pick(seed: string, n: number): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return (h >>> 0) % n
}

/** One step's executive, face, card and bark; undefined for steps nobody plays. `step` is its index in the turn. */
export function boardroomBeat(event: GameEvent, step: number): BoardroomBeat | undefined {
  const exec = execFor(event)
  if (!exec) return undefined
  const mood = moodFor(event)
  const region = 'region' in event ? REGIONS[event.region as keyof typeof REGIONS]?.name ?? '' : ''
  const lines = BARKS[exec][mood].filter((l) => region || !l.includes('{region}'))
  const line = lines[pick(`${event.type}:${region}:${step}`, lines.length)]!
  return { exec, mood, bark: line.replaceAll('{region}', region), card: cardFor(event) }
}

/** Cath's reply to the last executive who spoke in a turn. */
export function cathReply(exec: Exec, turnSeed: string): string {
  const lines = REPLIES[exec]
  return lines[pick(turnSeed, lines.length)]!
}

/** A piece flying from its corporation's HQ to the hex it lands on during an enemy-turn step. */
export interface Flight {
  faction: Faction
  piece: 'outlet' | 'buyout' | 'doubt'
  to: RegionId
  /** Plan item 966: an Expand's piece drops onto its hex; a Scout's flies in on a drone's straight dashed line. */
  move: 'expand' | 'scout'
}

/** The pieces a step sends out of the HQs: an Expand's piece, a Scout's Outlet (and its Doubt). */
export function flightsFor(event: GameEvent): Flight[] {
  switch (event.type) {
    case 'expand':
      return [{ faction: event.piece === 'doubt' ? 'candor' : 'hollowell', piece: event.piece, to: event.region, move: 'expand' }]
    case 'scout':
      return [
        { faction: 'hollowell', piece: 'outlet', to: event.region, move: 'scout' },
        ...(event.doubtAdded ? [{ faction: 'candor' as const, piece: 'doubt' as const, to: event.region, move: 'scout' as const }] : []),
      ]
    default:
      return []
  }
}

/** The hexes in the bottom row of the map: a step there docks the strip at the top so the hex stays in view. */
const BOTTOM_ROW: ReadonlySet<RegionId> = new Set<RegionId>(['oakvale', 'shingleBay'])

/** Where the boardroom strip sits for a step on `region`: away from the hex it plays on. */
export function stripDock(region: RegionId | undefined): 'top' | 'bottom' {
  return region && BOTTOM_ROW.has(region) ? 'top' : 'bottom'
}

/**
 * Plan item 92: the board as it stands after the first `shown` steps of an enemy turn, so each change
 * waits for its step instead of the whole turn showing under the first flight. `after` is the state the
 * turn ended in and `before` the one it started from; the steps not yet shown are rewound from `after`
 * (an Outlet, Buyout or Doubt taken back, a Lost Land lifted, a removed Stall put back), never past
 * `before` (a step logged against an empty pool placed nothing). Liberation follows its own events.
 */
export function stagedRegions(
  before: Record<RegionId, RegionState>,
  after: Record<RegionId, RegionState>,
  events: readonly GameEvent[],
  shown: number,
): Record<RegionId, RegionState> {
  if (shown >= events.length) return after
  const out = { ...after }
  const edit = (id: RegionId): RegionState => (out[id] = out[id] === after[id] ? { ...after[id], stalls: { ...after[id].stalls } } : out[id])
  for (let i = Math.max(0, shown); i < events.length; i++) {
    const e = events[i]!
    switch (e.type) {
      case 'expand': {
        const r = edit(e.region)
        if (e.piece === 'outlet') r.outlets = Math.max(before[e.region].outlets, r.outlets - 1)
        else if (e.piece === 'buyout') r.buyouts = Math.max(before[e.region].buyouts, r.buyouts - 1)
        else r.doubt = Math.max(before[e.region].doubt, r.doubt - 1)
        break
      }
      case 'scout': {
        const r = edit(e.region)
        r.outlets = Math.max(before[e.region].outlets, r.outlets - 1)
        if (e.doubtAdded) r.doubt = Math.max(before[e.region].doubt, r.doubt - 1)
        break
      }
      case 'squeeze': {
        const r = edit(e.region)
        if (e.lostLand) r.lostLand = Math.max(before[e.region].lostLand, r.lostLand - 1)
        if (e.stallRemoved) {
          const lost = (Object.keys(before[e.region].stalls) as ProducerId[]).find((p) => (before[e.region].stalls[p] ?? 0) > (r.stalls[p] ?? 0))
          if (lost) r.stalls[lost] = (r.stalls[lost] ?? 0) + 1
        }
        break
      }
      case 'liberated': {
        const r = edit(e.region)
        r.liberated = before[e.region].liberated
        r.everLiberated = before[e.region].everLiberated
        break
      }
      default:
        break
    }
  }
  return out
}

/**
 * Plan item 966: the Trust jar and the Land deeds as they stand after the first `shown` steps of an enemy turn, so
 * a Squeeze's loss ticks down on its own beat rather than before the turn plays. Rewinds the losses of the
 * Squeezes not yet shown from the turn's end state.
 */
export function stagedCounters(
  after: { publicTrust: number; lostLandPool: number },
  events: readonly GameEvent[],
  shown: number,
): { publicTrust: number; lostLandPool: number } {
  let { publicTrust, lostLandPool } = after
  for (let i = Math.max(0, shown); i < events.length; i++) {
    const e = events[i]!
    if (e.type !== 'squeeze') continue
    publicTrust += e.trustLoss
    if (e.lostLand) lostLandPool += 1
  }
  return { publicTrust, lostLandPool }
}

/** Plan item 966: a beat's flights leave the HQs this many ms apart, all of them within 300 ms. */
export function flightStaggerMs(n: number): number {
  return n > 1 ? Math.min(100, 300 / (n - 1)) : 0
}
