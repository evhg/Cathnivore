import { describe, expect, it } from 'vitest'
import { beaWateringSvg } from '../games/runnel/src/gardenart'

// Plan item 921: Bea drawn to the family's art: every mood has eyes with a catch-light each, brows, cheeks and a mouth.
describe('item 921: Bea', () => {
  for (const mood of ['cheer', 'proud', 'waiting'] as const) {
    it(`draws a whole face when ${mood}`, () => {
      const svg = beaWateringSvg(undefined, mood)
      expect(svg).toContain(`is-${mood}`)
      expect(svg.match(/class="ga-eye-hi"/g)?.length).toBe(2)
      expect(svg).toContain('ga-brow')
      expect(svg.match(/class="ga-cheek"/g)?.length).toBe(2)
      expect(svg).toMatch(/ga-mouth/)
      expect(svg).toContain('viewBox="-16 -18 32 32"')
    })
  }
  it('opens her mouth to cheer and not otherwise', () => {
    expect(beaWateringSvg(undefined, 'cheer')).toContain('class="ga-mouth"')
    expect(beaWateringSvg(undefined, 'waiting')).not.toContain('class="ga-mouth"')
  })
})
