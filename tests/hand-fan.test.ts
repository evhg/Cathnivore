import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { FAN_LIFT_MIN, SPINE_SHORT, FAN_LIFT_W, FAN_STRIP_MIN, SPINE_LONG, fanLayout, fanLiftWidth, spineLength } from '../src/ui/handFan'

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
  it('fits seven cards whole at 375 and eight at 390 beside the not-yet stub (34 px), the lifted card 150 px+', () => {
    for (const [n, row] of [[7, 375], [8, 390]] as const) {
      const avail = row - 36 - 34
      const W = fanLiftWidth(n, FAN_LIFT_W, avail)
      expect(W).toBeGreaterThanOrEqual(FAN_LIFT_MIN)
      const f = fanLayout(Array(n).fill(104), 2, W, avail)
      expect(f.span, `${n} cards at ${row}`).toBeLessThanOrEqual(avail)
      expect(f.strip).toBeGreaterThanOrEqual(FAN_STRIP_MIN)
    }
  })
  it('keeps the lifted card at full width when the hand fits anyway, and never under 150 px', () => {
    expect(fanLiftWidth(5, FAN_LIFT_W, 305)).toBe(FAN_LIFT_W)
    expect(fanLiftWidth(14, FAN_LIFT_W, 305)).toBe(FAN_LIFT_W)
  })
})

describe('spine names', () => {
  it('counts a soft hyphen as nothing, so Reconnaissance sets on two lines at its hyphen', () => {
    expect(spineLength('Recon\u00adnaissance')).toBe(14)
    expect(spineLength('Recon\u00adnaissance')).toBeGreaterThan(SPINE_LONG)
    expect(spineLength('Open Stall')).toBeLessThanOrEqual(SPINE_LONG)
  })
  it('gives every card name over 21 letters a short spine (two lines up a 375 px card hold about 21)', () => {
    const dir = new URL('../src/content/', import.meta.url)
    const names = readdirSync(dir)
      .filter((f) => f.endsWith('.ts'))
      .flatMap((f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/name: '([^']+)'/g)].map((m) => m[1]!))
    for (const n of names.filter((n) => spineLength(n) > 21)) expect(SPINE_SHORT[n], n).toBeTruthy()
    for (const s of Object.values(SPINE_SHORT)) expect(spineLength(s)).toBeLessThanOrEqual(21)
  })
})
