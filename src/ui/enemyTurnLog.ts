import { REGIONS } from '../content/map'
import { AGENDA_CARDS_BY_ID } from '../content/agenda'
import { PRODUCERS } from '../content/producers'
import type { GameEvent, GameState, RegionId } from '../engine/types'

// SPEC 10.2: "the enemy turn plays back as a short series of steps, at most 1 second each, each with a
// caption such as 'Squeeze in Highmoor: 1 Lost Land.'" `runEnemyTurn`/`cleanup` already append one
// `GameEvent` per step to `state.log` (agenda, squeeze, expand, scout, plus any liberated/riftSplit they
// trigger); this just turns the slice of the log added by one `applyAction` call into captions.

// The enemy turn starts by resolving Agenda (SPEC 4.5.3), so the first 'agenda' event in the
// newly-appended log entries marks where the player's own action ends and the enemy turn begins. A
// campaign chapter with Agenda switched off (SPEC 8.1, chapters 1-4) starts it at its first Squeeze,
// Expand or Scout instead: without that, chapter 1's enemy turn used to play back nothing at all.
const ENEMY_STEP_TYPES: ReadonlySet<GameEvent['type']> = new Set(['agenda', 'squeeze', 'expand', 'scout'])
export function enemyTurnEvents(previous: GameState, next: GameState): GameEvent[] {
  const added = next.log.slice(previous.log.length)
  const start = added.findIndex((e) => ENEMY_STEP_TYPES.has(e.type))
  return start === -1 ? [] : added.slice(start)
}

export function captionFor(event: GameEvent): string {
  switch (event.type) {
    case 'agenda': {
      const card = AGENDA_CARDS_BY_ID.get(event.cardId)
      const bonus = event.bonusSkipped ? ' (bonus skipped — Rift 3+)' : ''
      return card ? `${card.headline}${bonus}` : `Agenda: ${event.cardId}`
    }
    case 'scout': {
      const region = REGIONS[event.region].name
      return event.doubtAdded ? `Scout in ${region}: 1 Outlet, 1 Doubt.` : `Scout in ${region}: 1 Outlet.`
    }
    case 'expand': {
      const region = REGIONS[event.region].name
      const piece = event.piece === 'outlet' ? 'Outlet' : event.piece === 'buyout' ? 'Buyout' : 'Doubt'
      return `Expand in ${region}: 1 ${piece}.`
    }
    case 'squeeze': {
      const region = REGIONS[event.region].name
      const parts: string[] = []
      if (event.lostLand) parts.push('1 Lost Land')
      if (event.stallRemoved) parts.push('1 Stall removed')
      if (event.trustLoss > 0) parts.push(`Trust -${event.trustLoss}`)
      return parts.length > 0 ? `Squeeze in ${region}: ${parts.join(', ')}.` : `Squeeze in ${region}: held.`
    }
    case 'liberated':
      return `${REGIONS[event.region].name} liberated by ${PRODUCERS[event.producer].name}.`
    case 'riftSplit':
      return `Rift 6, The Split: ${event.faction === 'hollowell' ? 'Hollowell' : 'Candor'} loses half its pieces.`
    default:
      return ''
  }
}

// SPEC 8.1/8.2 ch3/ch6: finds the still-pending mid-game scripted-scene trigger in a game's log, if any.
// `round.ts` appends a `{type: 'trigger'}` event once, the moment a chapter's `scriptedTrigger` condition is
// reached, and it stays in `log` forever afterward (log entries are permanent history, never removed).
// The Scene overlay it triggers blocks every game action while it's pending (no action buttons render), so
// "at least one `{type: 'action'}` event exists later in the log" is durable proof the scene was already
// shown and dismissed in an earlier session — without it, a reload long after the scene was dismissed would
// find that same past trigger again and show the overlay a second time, re-blocking the current turn (a
// real bug this function fixes; see DECISIONS.md). `dismissedIds` covers same-session dismissal, which
// happens before any further action gets logged.
export function pendingMidSceneTrigger(
  log: GameEvent[],
  dismissedIds: string[],
): Extract<GameEvent, { type: 'trigger' }> | undefined {
  return log.find((event, i) => {
    if (event.type !== 'trigger') return false
    if (dismissedIds.includes(event.sceneId)) return false
    return !log.slice(i + 1).some((later) => later.type === 'action')
  }) as Extract<GameEvent, { type: 'trigger' }> | undefined
}

// The region an enemy-turn step happens in, if it has one (agenda steps are global).
export function eventRegion(event: GameEvent): RegionId | undefined {
  return 'region' in event ? (event.region as RegionId) : undefined
}

/**
 * Plan item 966: Hollowell's turn plays one beat per memo move, not one per piece. A beat is a run of consecutive
 * events of the same move (every piece an Expand places, Candor's Doubt among them, lands on one beat); an Agenda
 * headline, a liberation and a Rift split each keep a beat of their own. `last` is the beat's last event index,
 * so the board stages everything up to it when the beat plays.
 */
export type BeatKind = 'agenda' | 'squeeze' | 'expand' | 'scout' | 'liberated' | 'riftSplit' | 'other'
export interface TurnBeat {
  kind: BeatKind
  first: number
  last: number
}
const MOVE_KINDS: ReadonlySet<string> = new Set(['squeeze', 'expand', 'scout'])
export function turnBeats(events: readonly GameEvent[]): TurnBeat[] {
  const beats: TurnBeat[] = []
  events.forEach((e, i) => {
    const kind: BeatKind = ['agenda', 'squeeze', 'expand', 'scout', 'liberated', 'riftSplit'].includes(e.type) ? (e.type as BeatKind) : 'other'
    const prev = beats[beats.length - 1]
    if (prev && prev.kind === kind && MOVE_KINDS.has(kind)) prev.last = i
    else if (prev && kind === 'other') prev.last = i
    else beats.push({ kind, first: i, last: i })
  })
  return beats
}

const MOVE_NAME: Record<string, string> = { squeeze: 'Squeeze', expand: 'Expand', scout: 'Scout' }

/** One line for a beat: a single event keeps its caption; a move over several pieces names each region once. */
export function beatCaption(events: readonly GameEvent[], beat: TurnBeat): string {
  const own = events.slice(beat.first, beat.last + 1).filter((e) => captionFor(e))
  if (own.length <= 1 || !MOVE_NAME[beat.kind]) return own[0] ? captionFor(own[0]) : ''
  const byRegion = new Map<string, string[]>()
  for (const e of own) {
    const caption = captionFor(e)
    const at = caption.indexOf(': ')
    const name = 'region' in e ? REGIONS[e.region as RegionId].name : ''
    const what = at === -1 ? caption : caption.slice(at + 2).replace(/\.$/, '')
    byRegion.set(name, [...(byRegion.get(name) ?? []), what])
  }
  return `${MOVE_NAME[beat.kind]}: ${[...byRegion].map(([name, what]) => `${name} ${what.join(', ')}`).join('; ')}.`
}
