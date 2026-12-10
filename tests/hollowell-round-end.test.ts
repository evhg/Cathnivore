import { describe, expect, it } from 'vitest'
import { beatCaption, turnBeats } from '../src/ui/enemyTurnLog'
import { flightStaggerMs, stagedCounters } from '../src/ui/boardroom'
import { ENEMY_STEP_MS } from '../src/platform/settings'
import type { GameEvent } from '../src/engine/types'

// Plan item 966: Hollowell's round end plays one beat per memo move, each under a second, the whole turn in 4 s.
const turn: GameEvent[] = [
  { type: 'agenda', cardId: 'x' } as GameEvent,
  { type: 'squeeze', region: 'highmoor', lostLand: true, stallRemoved: false, trustLoss: 1 },
  { type: 'expand', region: 'brindleHills', piece: 'buyout' },
  { type: 'expand', region: 'brindleHills', piece: 'doubt' },
  { type: 'expand', region: 'highmoor', piece: 'buyout' },
  { type: 'scout', region: 'shingleBay', doubtAdded: false },
  { type: 'scout', region: 'saltmarsh', doubtAdded: false },
]

describe('Hollowell round end beats', () => {
  it('groups a move\'s pieces into one beat, in memo order', () => {
    expect(turnBeats(turn).map((b) => [b.kind, b.first, b.last])).toEqual([
      ['agenda', 0, 0],
      ['squeeze', 1, 1],
      ['expand', 2, 4],
      ['scout', 5, 6],
    ])
  })

  it('names each region of a move once', () => {
    const [, , expand, scout] = turnBeats(turn)
    expect(beatCaption(turn, expand!)).toBe('Expand: Brindle Hills 1 Buyout, 1 Doubt; Highmoor 1 Buyout.')
    expect(beatCaption(turn, scout!)).toBe('Scout: Shingle Bay 1 Outlet; Saltmarsh 1 Outlet.')
    expect(beatCaption(turn, turnBeats(turn)[1]!)).toBe('Squeeze in Highmoor: 1 Lost Land, Trust -1.')
  })

  it('folds a follow-on event (a scene trigger) into the beat that caused it', () => {
    const beats = turnBeats([...turn.slice(0, 2), { type: 'trigger', sceneId: 's' } as GameEvent])
    expect(beats.at(-1)).toMatchObject({ kind: 'squeeze', first: 1, last: 2 })
  })

  it('plays a full round end (four moves and Cath) in 4 s or less at Normal, each beat 500-900 ms', () => {
    expect(ENEMY_STEP_MS.normal).toBeGreaterThanOrEqual(500)
    expect(ENEMY_STEP_MS.normal).toBeLessThanOrEqual(900)
    expect((turnBeats(turn).length + 1) * ENEMY_STEP_MS.normal).toBeLessThanOrEqual(4000)
    // Every piece of a beat lands before the beat ends.
    expect(500 + flightStaggerMs(3) * 2).toBeLessThanOrEqual(ENEMY_STEP_MS.normal)
  })

  it('ticks Trust and Land down only on the Squeeze\'s own beat', () => {
    const after = { publicTrust: 7, lostLandPool: 9 }
    expect(stagedCounters(after, turn, 0)).toEqual({ publicTrust: 8, lostLandPool: 10 })
    expect(stagedCounters(after, turn, 1)).toEqual({ publicTrust: 8, lostLandPool: 10 })
    expect(stagedCounters(after, turn, 2)).toEqual(after)
    expect(stagedCounters(after, turn, turn.length)).toEqual(after)
  })
})
