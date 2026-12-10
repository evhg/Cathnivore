import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cathArrowPath } from '../src/ui/cathArrow'

// Plan item 958: Cath's chalk arrow runs from the card she'd play to her ring on its region.
const inside = (p: { x: number; y: number }, b: { left: number; top: number; right: number; bottom: number }) =>
  p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom

describe('cathArrowPath', () => {
  // Measured at 1440x900 (seed 13: Supply in Brindle Hills) and 390x844.
  const cases = [
    { name: 'desktop', card: { left: 1174, top: 733, right: 1314, bottom: 871 }, ring: { left: 555, top: 277, right: 750, bottom: 471 } },
    { name: 'phone', card: { left: 244, top: 652, right: 355, bottom: 773 }, ring: { left: 20, top: 256, right: 121, bottom: 357 } },
    { name: 'ring level with the card', card: { left: 600, top: 400, right: 700, bottom: 520 }, ring: { left: 100, top: 400, right: 220, bottom: 520 } },
  ]
  for (const c of cases) {
    it(`${c.name}: starts at the card's edge and ends on the ring's rim, inside its box`, () => {
      const p = cathArrowPath(c.card, c.ring)!
      expect(p).not.toBeNull()
      const pad = { left: c.card.left - 5, top: c.card.top - 5, right: c.card.right + 5, bottom: c.card.bottom + 5 }
      expect(inside(p.start, pad)).toBe(true)
      expect(inside(p.start, c.card)).toBe(false)
      expect(inside(p.end, c.ring)).toBe(true)
      const cx = (c.ring.left + c.ring.right) / 2
      const cy = (c.ring.top + c.ring.bottom) / 2
      const rad = Math.min(c.ring.right - c.ring.left, c.ring.bottom - c.ring.top) / 2
      expect(Math.abs(Math.hypot(p.end.x - cx, p.end.y - cy) - rad)).toBeLessThan(0.5)
      expect(p.d.startsWith(`M${p.start.x} ${p.start.y}Q`)).toBe(true)
      expect(p.d.endsWith(`${p.end.x} ${p.end.y}`)).toBe(true)
      expect(p.head).toContain(`L${p.end.x} ${p.end.y}L`)
    })
  }
  it('draws nothing when the card sits on the ring', () => {
    expect(cathArrowPath({ left: 100, top: 100, right: 200, bottom: 200 }, { left: 110, top: 110, right: 190, bottom: 190 })).toBeNull()
  })
})

// Plan item 958: her chalk (ring, ripple, arrow) stands 3:1 or better on every region's fill, light and dark.
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number]
  return (x + 0.05) / (y + 0.05)
}
describe('Cath chalk tokens', () => {
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
  const light = css.slice(0, css.indexOf('@media (prefers-color-scheme: dark)'))
  const dark = css.slice(css.lastIndexOf('--cath-chalk: #'))
  const token = (block: string, name: string): string => {
    const v = new RegExp(`--${name}:\\s*([^;]+);`).exec(block)![1]!.trim()
    const ref = /^var\(--([a-z-]+)\)$/.exec(v)
    return ref ? token(block, ref[1]!) : v
  }
  for (const [theme, block] of [['light', light], ['dark', dark]] as const)
    it(`${theme}: 3:1 or better on every region fill`, () => {
      const chalk = token(block, 'cath-chalk')
      for (const r of ['pasture', 'crop', 'coast', 'capital']) expect(contrast(chalk, token(block, `region-${r}`)), `${theme} ${r}`).toBeGreaterThanOrEqual(3)
    })
})
