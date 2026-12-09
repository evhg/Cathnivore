import { describe, expect, it } from 'vitest'
import { createGame } from '../src/engine/state'
import { ALL_REGION_IDS } from '../src/content/map'
import { legalActions } from '../src/engine/actions'
import { cathPickName } from '../src/ui/actionLabel'

// Plan item 936: Cath's tip names the card as its face reads, never 'the leaf'.
describe('cathPickName', () => {
  it('names every legal first move by its card, with its region where it has one', () => {
    const state = createGame({ producers: ['mara', 'tomas'], difficulty: 'normal', activeRegions: ALL_REGION_IDS }, 7)
    const names = legalActions(state).map((a) => [a.kind, cathPickName(a, state)] as const)
    expect(names.length).toBeGreaterThan(0)
    for (const [kind, name] of names) {
      expect(name).not.toMatch(/leaf|undefined/)
      if (kind === 'openStall' || kind === 'supplyOutlets' || kind === 'rebut') expect(name).toMatch(/ in [A-Z]/)
      if (kind === 'sell') expect(name).toBe('Sell')
      if (kind === 'graft') expect(name).toBe('Graft')
    }
  })
})
