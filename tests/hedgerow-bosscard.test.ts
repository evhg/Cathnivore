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
