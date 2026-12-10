import { describe, expect, it } from 'vitest'
import { createGame } from '../src/engine/state'
import { ALL_REGION_IDS } from '../src/content/map'
import { applyActionEffect } from '../src/engine/actions'
import { actionEffect, actionGain, actionLabel, improvementGist, pickGist, schemeGist } from '../src/ui/actionLabel'
import { ALL_PRODUCER_IDS, PRODUCERS } from '../src/content/producers'
import { SCHEMES } from '../src/content/schemes'
import { IMPROVEMENTS } from '../src/content/improvements'
import type { Action, GameState } from '../src/engine/types'

// Plan item 936: Sell's and Graft's cards say what the play gives, in words and chips, and the engine pays exactly
// that, with or without the Improvements that raise it (a card read '+1 Produce, +1 Mark' after Compost Exchange).
const BONUSES = [[], ['compost-exchange'], ['seed-library'], ['wagon-wheel-press'], ['polytunnel'], ['compost-exchange', 'seed-library', 'wagon-wheel-press', 'polytunnel']]

function withImprovements(ids: string[]): GameState {
  const s = createGame({ producers: ['mara', 'tomas'], difficulty: 'normal', activeRegions: ALL_REGION_IDS }, 7)
  const p = s.activeProducer
  return { ...s, producers: { ...s.producers, [p]: { ...s.producers[p], improvements: [...s.producers[p].improvements, ...ids], resources: { ...s.producers[p].resources, produce: 3 } } } }
}

describe('actionEffect', () => {
  for (const ids of BONUSES) {
    it(`matches the engine's payout with ${ids.join(', ') || 'no Improvements'}`, () => {
      const state = withImprovements(ids)
      const actions: Action[] = [{ kind: 'graft' }, { kind: 'sell', count: 1 }, { kind: 'sell', count: 2 }, { kind: 'sell', count: 3 }]
      for (const action of actions) {
        const before = state.producers[state.activeProducer].resources
        const after = applyActionEffect(state, action).producers[state.activeProducer].resources
        const gain = actionGain(action, state)!
        const spent = action.kind === 'sell' ? action.count : 0
        expect(after.produce - before.produce).toBe(gain.produce - spent)
        expect(after.marks - before.marks).toBe(gain.marks)
        expect(after.goodwill - before.goodwill).toBe(gain.goodwill)
        const words = actionEffect(action, state)!
        // every resource the play gives is named with its count, and nothing else
        const named = Object.fromEntries([...words.matchAll(/(\d+) (Produce|Marks?|Goodwill)/g)].map((m) => [m[2]!.replace(/s$/, ''), Number(m[1])]))
        if (action.kind === 'sell') expect(named.Produce).toBe(action.count)
        else expect(named.Produce).toBe(gain.produce)
        expect(named.Mark ?? 0).toBe(gain.marks)
        expect(named.Goodwill ?? 0).toBe(gain.goodwill)
        expect(actionLabel(action, state)).toContain(action.kind === 'sell' ? words : `+${gain.produce} Produce`)
      }
    })
  }
  it('keeps the plain labels the specs match by name', () => {
    const state = withImprovements([])
    expect(actionLabel({ kind: 'graft' }, state)).toBe('Graft: +1 Produce, +1 Mark')
    expect(actionLabel({ kind: 'sell', count: 2 }, state)).toBe('Sell 2 Produce for 2 Marks')
    expect(actionEffect({ kind: 'graft' }, state)).toBe('Earn 1 Produce, 1 Mark')
  })
})

// Plan item 936: an Invest card's face says its Improvement's ability in one short line, built from the rules text:
// every card has one, it fits a card's line, and every number and resource it names is in the rules text.
describe('improvementGist', () => {
  for (const card of IMPROVEMENTS) {
    it(`${card.name}: '${improvementGist(card.text) ?? '-'}'`, () => {
      const gist = improvementGist(card.text)
      expect(gist, card.text).toBeDefined()
      expect(gist!.length).toBeLessThanOrEqual(28)
      for (const n of gist!.match(/\d+/g) ?? []) expect(card.text).toContain(n)
      for (const w of gist!.match(/Produce|Marks?|Goodwill|Rift|Rebut|Schemes?|Sells?|Grafts?|Supply|Buyouts?|Invest|Pasture|Coast|Crop|Community|Science|Shingle/g) ?? [])
        expect(card.text.replace(/Improvements/, 'Invest')).toContain(w.replace(/^(Sell|Graft|Rebut)s$/, '$1').replace(/^Buyout$/, 'Buyouts'))
    })
  }
  it('names production as production, a one-off as now', () => {
    expect(improvementGist('+1 Mark production.')).toBe('+1 Mark production')
    expect(improvementGist('+1 Produce production and +1 Mark production.')).toBe('+1 Produce +1 Mark')
    expect(improvementGist('Immediately gain 3 Marks.')).toBe('3 Marks now')
    expect(improvementGist('Something new the phrasing does not know.')).toBeUndefined()
  })
})

describe('schemeGist', () => {
  for (const card of SCHEMES) {
    it(`${card.name}: '${schemeGist(card.text) ?? '-'}'`, () => {
      const gist = schemeGist(card.text)
      expect(gist, card.text).toBeDefined()
      expect(gist!.length).toBeLessThanOrEqual(28)
      // its numbers are the rules text's ('2' may be written 'two' there)
      for (const n of gist!.match(/\d+/g) ?? []) expect(card.text.replace(/\btwo\b/g, '2')).toContain(n)
      for (const w of gist!.match(/Produce|Marks?|Goodwill|Rift|Outlets?|Buyouts?|Doubt|Stall|Pressure|Agenda|Squeeze|Expand|Trust/g) ?? []) expect(card.text).toContain(w)
    })
  }
})

// Plan item 936: a region card's second line says what it does, not 'Pick a region'; every region-targeted Role has
// one, short enough for one line on a 135 px card, and it says what the Role's rules text says.
describe('pickGist', () => {
  const base = createGame({ producers: ['mara', 'tomas'], difficulty: 'normal', activeRegions: ALL_REGION_IDS }, 7)
  it('gives Open Stall an effect line', () => {
    expect(pickGist({ kind: 'openStall', region: 'oakvale' } as Action, base, false)).toBe('+1 Stall, you pick')
  })
  for (const id of ALL_PRODUCER_IDS) {
    it(`words ${PRODUCERS[id].roleName}'s ability`, () => {
      const state = { ...base, activeProducer: id }
      const regional = /region/.test(PRODUCERS[id].roleAbility)
      for (const single of [true, false]) {
        const g = pickGist({ kind: 'role', targetRegion: 'oakvale' }, state, single)
        if (!regional) { expect(g).toBeUndefined(); continue }
        expect(g, PRODUCERS[id].roleAbility).toBeDefined()
        expect(g!.length).toBeLessThanOrEqual(single ? 10 : 20)
        const key = /Expand/.test(g!) ? 'Expand' : /Doubt/.test(g!) ? 'Doubt' : /Stall/.test(g!) ? 'Stall' : '?'
        expect(PRODUCERS[id].roleAbility).toContain(key)
      }
    })
  }
})
