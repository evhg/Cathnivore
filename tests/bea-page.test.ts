import { describe, expect, it } from 'vitest'
import { createGame } from '../src/engine/state'
import { applyAction } from '../src/engine/actions'
import { createRng } from '../src/engine/rng'
import { ALL_REGION_IDS } from '../src/content/map'
import { HeuristicBot } from '../src/ai/heuristic'
import { RACE_XL, RACE_XR, beaCaption, beaGoods, beaPage, beaRace, type BeaPageModel } from '../src/ui/beaPage'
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

// Plan item 964: the slate is a race. Each line's marker stands at its newest count's round and value (spread apart
// only when the two would overlap), each line's pace is projected to the finish or to 0, and Hollowell's van stands at
// the rounds played.
describe("Bea's race (plan item 964)", () => {
  const model = (points: [number, number][], rounds = 10): BeaPageModel => ({
    points: points.map(([trust, land], round) => ({ round, trust, land })),
    stamps: [],
    top: 10,
    rounds,
    goods: 0,
    caption: '',
    freed: [],
    goal: 5,
    lostRounds: [],
  })

  it('opens with both markers at the start, apart, and a flat projection to the finish', () => {
    const r = beaRace(model([[10, 10]]), 80)
    expect(r.x(0)).toBe(RACE_XL)
    expect(r.x(10)).toBe(RACE_XR)
    const [t, l] = r.markers
    expect(t!.x).toBe(RACE_XL)
    expect(l!.x).toBe(RACE_XL)
    expect(l!.y - t!.y).toBeGreaterThanOrEqual(9)
    expect(t!.y).toBeGreaterThanOrEqual(r.top - 2)
    for (const p of r.projection) {
      expect(p.fails).toBe(false)
      expect(p.x2).toBe(RACE_XR)
      expect(p.y2).toBeCloseTo(p.y1)
    }
    expect(r.hollowellX).toBe(RACE_XL)
  })

  it('moves each marker to its newest count, and the van a round on', () => {
    const r = beaRace(model([[10, 10], [9, 8], [8, 4]]), 80)
    const [t, l] = r.markers
    expect(t).toMatchObject({ line: 'trust', x: r.x(2), y: r.y(8), value: 8 })
    expect(l).toMatchObject({ line: 'land', x: r.x(2), y: r.y(4), value: 4 })
    expect(r.hollowellX).toBe(r.x(2))
    // markers stay in the lines' order: the higher count above
    expect(t!.y).toBeLessThan(l!.y)
  })

  it('spreads markers that would overlap, around their mid point and inside the chart', () => {
    const r = beaRace(model([[10, 10], [5, 5]]), 80)
    const [t, l] = r.markers
    expect(l!.y - t!.y).toBeCloseTo(9)
    expect((t!.y + l!.y) / 2).toBeCloseTo(r.y(5))
    const low = beaRace(model([[10, 10], [0, 1]]), 80)
    for (const m of low.markers) expect(m.y).toBeLessThanOrEqual(low.zero + 2)
    // (land is the higher count here, so it sits above)
    expect(low.markers[1]!.y).toBeLessThan(low.markers[0]!.y)
  })

  it("projects each line's pace: on to the finish, or crossed at 0 where it gets there first", () => {
    const r = beaRace(model([[10, 10], [8, 10], [6, 10]]), 80)
    const [t, l] = r.projection
    // trust falls 2 a round: from 6 at round 2 it reaches 0 at round 5
    expect(t!.fails).toBe(true)
    expect(t!.x2).toBeCloseTo(r.x(5))
    expect(t!.y2).toBeCloseTo(r.zero)
    expect(l!.fails).toBe(false)
    expect(l!.x2).toBe(RACE_XR)
  })

  it('keeps a numbers row on a tall slate only', () => {
    expect(beaRace(model([[10, 10]]), 80).numbersY).toBeNull()
    expect(beaRace(model([[10, 10]]), 130).numbersY).toBeGreaterThan(beaRace(model([[10, 10]]), 130).laneY)
  })
})
