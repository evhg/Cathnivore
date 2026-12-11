import { describe, expect, it } from 'vitest'
import { FAN_LIFT_W, FAN_STRIP_MIN, fanLayout } from '../src/ui/handFan'

// Plan item 978: the phone hand as one held fan, the lifted card whole and every other card a strip with its name.
// (spineName reads the DOM; e2e/phone-hand-whole.spec.ts checks the names the spines show.)
describe('fanLayout', () => {
  const rest = [112, 110, 109, 109, 144, 112]
  it('fits a six-card hand in a 390 px phone row between 16 px gutters, 40 px+ of each card showing', () => {
    const f = fanLayout(rest, 4, FAN_LIFT_W, 390 - 32)
    expect(f.span).toBeLessThanOrEqual(358)
    expect(f.strip).toBeGreaterThanOrEqual(40)
    expect(f.sides).toEqual(['l', 'l', 'l', 'l', '', 'r'])
    // each card before the lifted one starts one strip after the last; the lifted card stands whole on them
    expect(f.lefts.slice(0, 5)).toEqual([0, 1, 2, 3, 4].map((i) => i * f.strip))
    // a card after it ends one strip past the lifted card's right edge
    expect(f.lefts[5]! + rest[5]!).toBe(f.lefts[4]! + FAN_LIFT_W + f.strip)
    expect(f.lefts[5]! + rest[5]!).toBe(f.span)
  })
  it('keeps 36 px+ strips for six cards at 375 px', () => {
    expect(fanLayout(rest, 4, FAN_LIFT_W, 375 - 32).strip).toBeGreaterThanOrEqual(36)
  })
  it('lifts the first card: the rest show their right edges', () => {
    const f = fanLayout([110, 110, 110], 0, FAN_LIFT_W, 358)
    expect(f.sides).toEqual(['', 'r', 'r'])
    expect(f.lefts[0]).toBe(0)
  })
  it('never narrows a strip below the spine minimum: a big hand swipes instead', () => {
    const f = fanLayout(Array(14).fill(110), 3, FAN_LIFT_W, 358)
    expect(f.strip).toBe(FAN_STRIP_MIN)
    expect(f.span).toBeGreaterThan(358)
  })
})

