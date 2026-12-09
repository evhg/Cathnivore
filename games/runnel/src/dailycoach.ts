// Plan item 934: a first-day lesson on the daily's own board. A player who has never solved a daily (whether they
// played the four-tile lesson and the climb or skipped them) gets three steps on today's board: turn the tile the
// spring runs into, pin a tile that carries water, then reach a field. Each step rings one tile and has its own line
// from Cath. Pure rules here; main.ts draws the ring and the hand.

import { computeFlow, currentMask, neighbourTable, tapsToSolve, type Cell } from './engine'
import type { CathExpression } from '../../../shared/cath/cath'
import type { SaveData } from './store'

export interface CoachStep {
  expression: CathExpression
  ask: string
}

export const COACH_STEPS: readonly CoachStep[] = [
  { expression: 'smirk', ask: "Today's field. Tap the ringed tile until the water runs on along its grooves. The spring's where it starts." },
  { expression: 'determined', ask: "It's flowing. Happy with that tile? Hold it down to pin it, so a stray tap can't turn it." },
  { expression: 'wink', ask: "Good. Now follow the water on to a field: 'Fields watered' counts every one it reaches." },
]
export const COACH_DONE: CoachStep = { expression: 'smirk', ask: "That's a field drinking. Every field, no spills, and the day's yours." }

/** Whether today's daily should open with the coach: no daily solved yet, the coach not finished, the board fresh. */
export function coachWanted(data: SaveData, taps: number, solved: boolean): boolean {
  return !data.dailyCoach && Object.keys(data.results).length === 0 && taps === 0 && !solved
}

/** The tile to turn next: a dry, turnable tile that a wet tile sitting as solved opens onto, nearest the spring (on a
 *  fresh board, usually the tile the spring runs into). -1 when there is none. */
export function frontierTile(cells: readonly Cell[]): number {
  const flow = computeFlow(cells)
  const nb = neighbourTable(cells)
  let best = -1
  let bestDepth = Infinity
  // A daily's spring turns too: if it doesn't sit as solved, it is the tile to turn.
  const spring = cells.findIndex((c) => c.kind === 'spring' && !c.fixed && !c.locked && tapsToSolve(c) !== 0)
  if (spring >= 0) return spring
  for (const w of flow.wet) {
    // (only from a tile that sits as solved, so its openings are the solution's and the tile beyond can connect; a
    // reservoir passes no water on)
    if (cells[w]!.reservoir || tapsToSolve(cells[w]!) !== 0) continue
    // (a bridge passes water straight across: out by the side opposite the way it came in)
    const inn = flow.inflow.get(w)
    const mask = cells[w]!.bridge ? (inn === undefined ? 0 : 1 << ((inn + 3) % 6)) : currentMask(cells[w]!)
    const depth = flow.depth.get(w) ?? 0
    for (let d = 0; d < 6; d++) {
      if (!(mask & (1 << d))) continue
      const n = nb[w]![d]!
      const c = cells[n]
      if (n < 0 || !c || flow.wet.has(n) || c.fixed || c.locked || c.reservoir || c.bridge || (c.kind !== 'channel' && c.kind !== 'field')) continue
      if (depth < bestDepth) {
        best = n
        bestDepth = depth
      }
    }
  }
  if (best >= 0) return best
  // Else the water runs through a tile turned wrong (it joins by chance): that tile, nearest the spring.
  for (const w of flow.wet) {
    const c = cells[w]!
    if (c.fixed || c.locked || c.reservoir || c.bridge || c.kind === 'stone' || tapsToSolve(c) === 0) continue
    const depth = flow.depth.get(w) ?? 0
    if (depth < bestDepth) {
      best = w
      bestDepth = depth
    }
  }
  return best
}

/** The tile to pin: the one just turned if it carries water and sits as solved (the spring included), else the wet,
 *  solved, unpinned tile nearest the spring. -1 when none fits (the step is then skipped). */
export function pinTile(cells: readonly Cell[], turned: number): number {
  const flow = computeFlow(cells)
  const ok = (i: number) => {
    const c = cells[i]
    return !!c && flow.wet.has(i) && c.kind !== 'stone' && !c.fixed && !c.locked && !c.reservoir && !c.bridge && tapsToSolve(c) === 0
  }
  if (turned >= 0 && ok(turned)) return turned
  let best = -1
  for (const i of flow.wet) if (ok(i) && (best < 0 || (flow.depth.get(i) ?? 0) < (flow.depth.get(best) ?? 0))) best = i
  return best
}

/** Step 1 is done when its ringed tile carries water in its solved turn (a turn that only spills doesn't count). */
export function turnDone(cells: readonly Cell[], target: number): boolean {
  const c = cells[target]
  return !!c && tapsToSolve(c) === 0 && computeFlow(cells).wet.has(target)
}
