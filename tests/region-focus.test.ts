import { describe, expect, it } from 'vitest'
import { createGame } from '../src/engine/state'
import { ALL_REGION_IDS } from '../src/content/map'
import { squeezeReading } from '../src/ui/grip'

// Plan item 925: the focus view's Squeeze reading follows SPEC 4.7.
describe('squeezeReading', () => {
  const base = () => createGame({ producers: ['mara', 'tomas'], difficulty: 'normal', activeRegions: ALL_REGION_IDS }, 7)
  it('counts damage as Outlets + 2 x Buyouts against the stalls', () => {
    const s = base()
    const r = s.regions.kingsmarket
    Object.assign(r, { outlets: 2, buyouts: 1, doubt: 3, stalls: {}, liberated: false })
    const q = squeezeReading(s, 'kingsmarket')
    expect(q.damage).toBe(4)
    expect(q.defence).toBe(0)
    expect(q.trust).toBe(2)
    expect(q.outcome).toBe('lost')
  })
  it('a stall is lost too at Defence + 3, and stalls that match the damage hold', () => {
    const s = base()
    const r = s.regions.kingsmarket
    Object.assign(r, { outlets: 4, buyouts: 0, doubt: 0, stalls: { mara: 1 }, liberated: false })
    expect(squeezeReading(s, 'kingsmarket').outcome).toBe('lost-stall')
    Object.assign(r, { outlets: 1, stalls: { mara: 1 } })
    expect(squeezeReading(s, 'kingsmarket').outcome).toBe('safe')
  })
  it('names when the Squeeze comes: freed, skipped, this round', () => {
    const s = base()
    Object.assign(s.regions.kingsmarket, { liberated: true })
    expect(squeezeReading(s, 'kingsmarket').when).toBe('freed')
    Object.assign(s.regions.kingsmarket, { liberated: false })
    s.squeezeSkip = ['kingsmarket']
    expect(squeezeReading(s, 'kingsmarket').when).toBe('skip')
    s.squeezeSkip = []
    s.squeeze = { regionTypes: ['capital'] } as never
    expect(squeezeReading(s, 'kingsmarket').when).toBe('now')
  })
})
