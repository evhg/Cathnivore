import { describe, expect, it } from 'vitest'
import { createGame } from '../src/engine/state'
import { applyAction } from '../src/engine/actions'
import { createRng } from '../src/engine/rng'
import { ALL_REGION_IDS } from '../src/content/map'
import { HeuristicBot } from '../src/ai/heuristic'
import { beaCaption, beaGoods, beaPage } from '../src/ui/beaPage'
import type { GameConfig, GameState } from '../src/engine/types'

// Plan item 889: Bea's ledger page, a point per round's end on each line, a stamp per liberated region, the stall's
// goods and one caption a round in her voice.
const CONFIG: GameConfig = { producers: ['mara', 'tomas'], difficulty: 'normal', activeRegions: ALL_REGION_IDS }

function playTo(seed: number, round: number): GameState {
  let state = createGame(CONFIG, seed)
  let rng = createRng(seed * 7919 + 3)
  for (let step = 0; step < 400 && !state.result && state.round < round; step++) {
    const [action, next] = HeuristicBot.chooseAction(state, rng)
    rng = next
    state = applyAction(state, action)
  }
  return state
}

describe("Bea's page (plan item 889)", () => {
  it('opens on round 1 with one point a line and an opening caption', () => {
    const m = beaPage(createGame(CONFIG, 5), 5)
    expect(m.points).toHaveLength(1)
    expect(m.stamps).toEqual([])
    expect(m.caption).toMatch(/^Round 1, chalk ready\./)
    expect(m.caption).not.toMatch(/to come/i)
  })

  it('plots a point per round played, stamps each liberated region once, and captions the newest round', () => {
    for (const seed of [1, 2, 3]) {
      const s = playTo(seed, 4)
      if (s.result) continue
      const m = beaPage(s, seed)
      expect(m.points.map((p) => p.round)).toEqual([0, 1, 2, 3])
      expect(m.points.at(-1)).toMatchObject({ trust: Math.max(0, s.publicTrust), land: s.lostLandPool })
      expect(m.top).toBeGreaterThanOrEqual(Math.max(...m.points.map((p) => Math.max(p.trust, p.land))))
      expect(m.rounds).toBeGreaterThanOrEqual(m.points.length - 1)
      expect(new Set(m.stamps.map((t) => t.region)).size).toBe(m.stamps.length)
      for (const t of m.stamps) expect(s.regions[t.region].everLiberated).toBe(true)
      expect(m.caption).toMatch(/^Round 3: /)
      expect(m.goods).toBe(beaGoods(s))
      expect(m.goods).toBeGreaterThanOrEqual(0)
      expect(m.goods).toBeLessThanOrEqual(6)
    }
  })

  it('says what the round did, most telling first', () => {
    const p = (round: number, trust: number, land: number) => ({ round, trust, land })
    expect(beaCaption([p(0, 8, 10), p(1, 8, 10)], [{ round: 1, region: 'oakvale' }])).toBe('Round 1: Oakvale is ours again! It gets a star.')
    expect(beaCaption([p(0, 8, 10), p(1, 7, 8)], [])).toBe('Round 1: Hollowell took 2 fields. I drew a cross.')
    expect(beaCaption([p(0, 8, 10), p(1, 6, 10)], [])).toBe("Round 1: Trust slipped 2. We'll win them back.")
    expect(beaCaption([p(0, 8, 10), p(1, 9, 10)], [])).toBe('Round 1: the town likes us more. Trust went up!')
    expect(beaCaption([p(0, 8, 10), p(1, 8, 10)], [])).toBe('Round 1: a steady round. Nothing slipped!')
    expect(beaCaption([p(0, 8, 10), p(1, 8, 10)], [], true)).toMatch(/^We won!/)
  })
})
