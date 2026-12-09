import { describe, expect, it } from 'vitest'
import { ENEMIES, isBig, type EnemyKind } from '../games/hedgerow/src/engine'
import { BOSS_PR, bossCard } from '../games/hedgerow/src/bossCard'

// Plan item 952: every boss arrives with Hollowell's kicker and one line of PR, short enough for a phone's card.
describe('Hedgerow boss launch card', () => {
  const bosses = (Object.keys(ENEMIES) as EnemyKind[]).filter(isBig)
  it('has a line for every boss, each short and quoted', () => {
    for (const k of bosses) {
      const c = bossCard(k, ENEMIES[k].name)
      expect(BOSS_PR[k], k).toBeTruthy()
      expect(c.name).toBe(ENEMIES[k].name)
      expect(c.pr.length, k).toBeLessThanOrEqual(56)
      expect(c.pr, k).toMatch(/^“.+”$/)
      expect(c.kicker.length, k).toBeLessThanOrEqual(40)
    }
  })
  it('falls back to Hollowell Heavy', () => {
    expect(bossCard('van' as EnemyKind, 'A van').kicker).toBe('Hollowell Heavy')
  })
})

import { bossPhase, sharePrice } from '../games/hedgerow/src/bossTicker'

// Plan item 952: the boss's health as Hollowell's share price, and its phases at 66% and 33%.
describe('Hedgerow boss share-price ticker', () => {
  it('reads the health within 1% as a price from 100.0', () => {
    for (const [hp, max] of [[4200, 4200], [2771, 4200], [1, 4200], [0, 4200], [999, 1000]] as const) {
      expect(Math.abs(sharePrice(hp, max) - (100 * hp) / max)).toBeLessThanOrEqual(1)
    }
    expect(sharePrice(4200, 4200)).toBe(100)
    expect(sharePrice(-5, 4200)).toBe(0)
  })
  it('turns its phase at 66% and 33%', () => {
    expect(bossPhase(0.7, 1)).toBe(0)
    expect(bossPhase(0.66, 1)).toBe(1)
    expect(bossPhase(0.4, 1)).toBe(1)
    expect(bossPhase(0.33, 1)).toBe(2)
    expect(bossPhase(0.05, 1)).toBe(2)
  })
})
