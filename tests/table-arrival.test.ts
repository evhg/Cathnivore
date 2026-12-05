import { describe, expect, it } from 'vitest'
import { ARRIVE_MS, ARRIVE_PHONE_MS, SIGN_MS, SIGN_PHONE_MS, captureArrival, figFlight, flipFrom, takeArrival } from '../src/ui/tableArrival'

// Plan item 865: Quick Game's Start lands on the table. The FLIP lays the table's board over the Setup's, and each
// portrait flies to a token on its home; the whole runs 900-1200 ms at D (sign + flight), about 700 on a phone.
describe('table arrival', () => {
  it('runs 900-1200 ms at D and about 700 ms on a phone', () => {
    expect(SIGN_MS + ARRIVE_MS).toBeGreaterThanOrEqual(900)
    expect(SIGN_MS + ARRIVE_MS).toBeLessThanOrEqual(1200)
    expect(Math.abs(SIGN_PHONE_MS + ARRIVE_PHONE_MS - 700)).toBeLessThanOrEqual(50)
  })

  it('lays the table board over the Setup board, centres matched, one uniform scale', () => {
    const host = { left: 300, top: 0, width: 1100, height: 900 }
    const to = { left: 500, top: 20, width: 700, height: 680 }
    const from = { left: 330, top: 450, width: 350, height: 340 }
    const f = flipFrom(from, to, host)
    expect(f.scale).toBeCloseTo(0.5, 2)
    // the board's centre, mapped through the transform (origin at the host's top-left), lands on the Setup's
    const cx = host.left + f.x + f.scale * (to.left + to.width / 2 - host.left)
    const cy = host.top + f.y + f.scale * (to.top + to.height / 2 - host.top)
    expect(Math.abs(cx - (from.left + from.width / 2))).toBeLessThanOrEqual(1)
    expect(Math.abs(cy - (from.top + from.height / 2))).toBeLessThanOrEqual(1)
  })

  it('flies a portrait to a token on its home, never growing it', () => {
    const f = figFlight({ left: 100, top: 100, width: 160, height: 120 }, { x: 600, y: 400 }, 48)
    expect(f).toEqual({ dx: 420, dy: 240, scale: 0.3 })
    expect(figFlight({ left: 0, top: 0, width: 20, height: 20 }, { x: 10, y: 10 }, 48).scale).toBe(1)
  })

  it('hands the capture over once', () => {
    captureArrival({ board: null, figs: [] })
    expect(takeArrival()).toEqual({ board: null, figs: [] })
    expect(takeArrival()).toBeNull()
  })
})
