import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Plan item 30: the channels read at a glance. Every Runnel palette (the summer base, the light seasons and the
// night palette) keeps a dry channel at 3:1 or more against its dry tile, and a wet channel against its wet tile.

const css = readFileSync(new URL('../games/runnel/src/tokens.css', import.meta.url), 'utf8')

/** The custom properties declared in the first block whose selector line matches `head`, from `from` on. */
function block(head: RegExp, from = 0): Record<string, string> {
  const m = head.exec(css.slice(from))
  if (!m) throw new Error(`no block ${head}`)
  const start = from + m.index + m[0].length
  const body = css.slice(start, css.indexOf('}', start))
  const out: Record<string, string> = {}
  for (const d of body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/gi)) out[d[1]!] = d[2]!
  return out
}

const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

const base = block(/:root\s*\{/)
const darkAt = css.indexOf('prefers-color-scheme: dark')
const lightAt = css.indexOf('prefers-color-scheme: light')
const palettes: Record<string, Record<string, string>> = {
  summer: base,
  spring: { ...base, ...block(/:root\[data-season='spring'\]\s*\{/, lightAt) },
  autumn: { ...base, ...block(/:root\[data-season='autumn'\]\s*\{/, lightAt) },
  winter: { ...base, ...block(/:root\[data-season='winter'\]\s*\{/, lightAt) },
  night: { ...base, ...block(/:root\s*\{/, darkAt) },
}

describe('Runnel channel contrast (plan item 30)', () => {
  for (const [name, p] of Object.entries(palettes)) {
    it(`${name}: dry and wet channels stand 3:1 or more off their tiles`, () => {
      // Plan item 50: every dry ground (fallow, meadow, field) keeps the floor.
      for (const ground of ['--dry', '--dry-meadow', '--dry-field']) expect(contrast(p['--groove']!, p[ground]!), ground).toBeGreaterThanOrEqual(3)
      expect(contrast(p['--groove-wet']!, p['--wet']!)).toBeGreaterThanOrEqual(3)
    })
  }
})

// Plan item 61: the ditch's halves. Whichever way the light falls, one slope of every dry ditch stands 3:1 or more
// off its ground, and the water stands off the bed it runs in.
describe('Runnel ditch contrast (plan item 61)', () => {
  for (const [name, p] of Object.entries(palettes)) {
    it(`${name}: a slope of every ditch reads on every ground, and the water on its bed`, () => {
      for (const ground of ['--dry', '--dry-meadow', '--dry-field']) {
        const best = Math.max(contrast(p['--bank-sun']!, p[ground]!), contrast(p['--bank-shade']!, p[ground]!))
        expect(best, ground).toBeGreaterThanOrEqual(3)
      }
      expect(Math.max(contrast(p['--bank-sun']!, p['--wet']!), contrast(p['--bank-shade']!, p['--wet']!))).toBeGreaterThanOrEqual(3)
      expect(contrast(p['--water']!, p['--groove-bed-wet']!)).toBeGreaterThanOrEqual(2)
    })
  }
})

// Plan item 277: a watered field answers the water: 3:1 or more in luminance against a dry field, in every palette.
describe('Runnel watered fields (plan item 277)', () => {
  for (const [name, p] of Object.entries(palettes))
    it(`${name}: a watered field stands 3:1 against a dry one`, () => {
      expect(p['--wet-field'], 'declared').toBeDefined()
      expect(contrast(p['--wet-field']!, p['--dry-field']!)).toBeGreaterThanOrEqual(3)
    })
})

// Plan item 723 (was item 421's pale sand): in daylight a dry ditch is a dark earth trench 3:1 or more off every dry
// ground, so the route reads before any water runs, and the channel's water stands 3:1 or more on that earth.
describe('Runnel readable water (plan items 421, 723)', () => {
  for (const name of ['summer', 'spring', 'autumn', 'winter'] as const) {
    it(`${name}: the dry bed is a dark trench and the water reads 3:1 against it`, () => {
      const p = palettes[name]!
      for (const ground of ['--dry', '--dry-meadow', '--dry-field']) expect(contrast(p['--groove-bed']!, p[ground]!), ground).toBeGreaterThanOrEqual(3)
      expect(contrast(p['--water-run']!, p['--groove-bed']!)).toBeGreaterThanOrEqual(3)
    })
    // Plan item 741: the dry floor is a step lighter than the trench's earth (a carved trough), still 3:1 off the ground
    it(`${name}: the dry ditch's floor stands 3:1 off every dry ground`, () => {
      const p = palettes[name]!
      for (const ground of ['--dry', '--dry-meadow', '--dry-field']) expect(contrast(p['--groove-floor']!, p[ground]!), ground).toBeGreaterThanOrEqual(3)
      expect(contrast(p['--groove-floor']!, p['--groove-bed']!)).toBeGreaterThan(1.2)
    })
  }
})

// ...and watered ground is green: a hue between yellow-green and green in every palette.
describe('Runnel watered ground (plan item 421)', () => {
  const hue = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
    const mx = Math.max(r, g, b)
    const d = mx - Math.min(r, g, b)
    if (!d) return -1
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
    return (h * 60 + 360) % 360
  }
  for (const [name, p] of Object.entries(palettes)) {
    it(`${name}: a watered field and tile are green`, () => {
      for (const t of ['--wet-field', '--wet']) expect(hue(p[t]!), t).toBeGreaterThanOrEqual(70)
      for (const t of ['--wet-field', '--wet']) expect(hue(p[t]!), t).toBeLessThanOrEqual(150)
    })
  }
})

// Plan item 783: in daylight a dry ditch is pale cracked clay, its floor at OKLab L 0.62-0.70 between a lighter lit wall
// and a darker shaded one, and its 3:1 off every dry ground is carried by the ink edge (items 723/741's dark earth still
// colours the wet bed's surrounds and the night palette).
describe('Runnel clay ditch (plan item 783)', () => {
  const okL = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  }
  for (const name of ['summer', 'spring', 'autumn', 'winter'] as const) {
    it(`${name}: the floor is pale clay and the ink edge stands 3:1 off every dry ground`, () => {
      const p = palettes[name]!
      expect(okL(p['--ditch-clay']!)).toBeGreaterThanOrEqual(0.62)
      expect(okL(p['--ditch-clay']!)).toBeLessThanOrEqual(0.7)
      expect(okL(p['--ditch-clay-lit']!)).toBeGreaterThan(okL(p['--ditch-clay']!))
      expect(okL(p['--ditch-clay-shade']!)).toBeLessThan(okL(p['--ditch-clay']!))
      for (const ground of ['--dry', '--dry-meadow', '--dry-field']) expect(contrast(p['--ditch-ink']!, p[ground]!), ground).toBeGreaterThanOrEqual(3)
    })
  }
})
