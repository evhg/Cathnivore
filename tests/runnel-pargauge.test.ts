import { describe, expect, it } from 'vitest'
import { parGauge } from '../games/runnel/src/pargauge'

// Plan item 864: the par sluice's state from the taps.
describe('parGauge', () => {
  it('starts full and drains a notch a tap', () => {
    expect(parGauge(0, 66)).toMatchObject({ state: 'under', fill: 1, left: 66, over: 0, word: '66 left', label: '0 of 66 taps' })
    const g = parGauge(25, 66)
    expect(g.state).toBe('under')
    expect(g.fill).toBeCloseTo(41 / 66)
    expect(g.label).toBe('25 of 66 taps')
  })
  it('reads on par at par, empty', () => {
    expect(parGauge(66, 66)).toMatchObject({ state: 'at', fill: 0, left: 0, over: 0, word: 'on par', label: '66 of 66 taps, on par' })
  })
  it('counts the taps past par', () => {
    expect(parGauge(69, 66)).toMatchObject({ state: 'over', fill: 0, over: 3, word: '3 over', label: '69 of 66 taps, 3 over par' })
  })
  it('never divides by a zero par', () => {
    expect(parGauge(0, 0).fill).toBe(1)
    expect(parGauge(2, 0).state).toBe('over')
  })
})
