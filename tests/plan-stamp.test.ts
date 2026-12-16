import { describe, expect, it } from 'vitest'
import { stampRadiusPx, stampSpot } from '../src/ui/planStamp'

// Plan item 1002: a plan stamp keeps off plates and pieces, prefers to keep off the landmark, and leaves the hex's
// face only where it has no neighbour and only inside the drawn board.
const inFace = (x: number, y: number, r: number) => {
  const a = (92 * 0.96 * Math.sqrt(3)) / 2 - 2
  return [0, 60, 120, 180, 240, 300].every((deg) => x * Math.cos((deg * Math.PI) / 180) + y * Math.sin((deg * Math.PI) / 180) <= a - r + 1e-6)
}

describe('stampSpot', () => {
  it('takes the right flank on an empty tile, inside the face', () => {
    const s = stampSpot([], [], 18)
    expect(s.clear).toBe(true)
    expect(s.x).toBeGreaterThan(40)
    expect(Math.abs(s.y)).toBeLessThan(1e-9)
    expect(inFace(s.x, s.y, 18)).toBe(true)
  })

  it('steps round a piece on the right flank and a plate up top', () => {
    const hard = [
      { x0: 20, y0: -30, x1: 80, y1: 30 },
      { x0: -80, y0: -80, x1: 80, y1: -40 },
    ]
    const s = stampSpot(hard, [], 16)
    expect(s.clear).toBe(true)
    const b = { x0: s.x - 16, y0: s.y - 16, x1: s.x + 16, y1: s.y + 16 }
    for (const h of hard) expect(b.x0 < h.x1 && h.x0 < b.x1 && b.y0 < h.y1 && h.y0 < b.y1).toBe(false)
    expect(inFace(s.x, s.y, 16)).toBe(true)
  })

  it('would rather cover the landmark than a piece', () => {
    // everything but the left flank is a piece; the left flank is the landmark
    const hard = [
      { x0: -20, y0: -100, x1: 100, y1: 100 },
      { x0: -100, y0: -100, x1: 100, y1: -20 },
      { x0: -100, y0: 20, x1: 100, y1: 100 },
    ]
    const s = stampSpot(hard, [{ x0: -80, y0: -20, x1: -30, y1: 20 }], 14)
    expect(s.clear).toBe(true)
    expect(s.x).toBeLessThan(-20)
  })

  it('leaves the face over an open side only, and never the board', () => {
    const hard = [{ x0: -100, y0: -100, x1: 100, y1: 100 }].map((b) => ({ ...b, x1: 50 }))
    // right flank blocked inside the face, open to the right: half over the rim
    const open = [true, false, false, false, false, false]
    const s = stampSpot(hard, [], 14, open)
    expect(s.clear).toBe(true)
    expect(s.x).toBeGreaterThan(60)
    // the same, but the board ends at the rim: no spot is clear
    const t = stampSpot(hard, [], 14, open, { x0: -200, y0: -200, x1: 74, y1: 200 })
    expect(t.clear).toBe(false)
  })

  it('sizes the stamp to the hex, 13-20 px', () => {
    expect(stampRadiusPx(40)).toBe(13)
    expect(stampRadiusPx(70)).toBe(14)
    expect(stampRadiusPx(200)).toBe(20)
  })
})
