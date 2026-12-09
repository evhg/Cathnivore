import { describe, expect, it } from 'vitest'
import { handView, handViewLabel } from '../src/ui/handCount'

// Plan item 895: the phone hand's count plate.
const card = (left: number, w = 100, later = false) => ({ left, right: left + w, later })
describe('handView', () => {
  it('counts the hand cards more than half in view', () => {
    const cards = [card(-160), card(-60), card(60), card(160), card(260), card(350), card(460, 100, true), card(500, 100, true)]
    const v = handView(cards, 0, 390)
    expect(v).toMatchObject({ first: 3, last: 5, total: 6, later: 2, laterShown: 0, canBack: true, canOn: true })
    expect(handViewLabel(v)).toEqual({ hand: '3–5 of 6', deck: '2 not yet' })
  })
  it('says one card as "n of m" and a deck in view', () => {
    const v = handView([card(-200), card(100), card(300, 100, true)], 0, 390)
    expect(handViewLabel(v).hand).toBe('2 of 2')
    expect(v.laterShown).toBe(1)
    expect(v.canOn).toBe(false)
  })
  it('names the hand by size when only the deck is in view', () => {
    const v = handView([card(-300), card(-200), card(50, 100, true)], 0, 390)
    expect(v.first).toBe(0)
    expect(handViewLabel(v)).toEqual({ hand: '2 in hand', deck: '1 not yet' })
  })
})
