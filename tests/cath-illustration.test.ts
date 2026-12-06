import { describe, expect, it } from 'vitest'
import { cathSvg, type CathOutfit } from '../shared/cath/cath'

// Plan item 442: Cath is illustrated, not flat avatar art: her hair is drawn in three or more fills (base, occluded
// edge, shine and glints) and her jacket in three or more (cloth, shade, lapels and seams), in every outfit.
const section = (svg: string, from: string, to: string): string => {
  const a = svg.indexOf(`class="${from}"`)
  const b = svg.indexOf(`class="${to}"`, a + 1)
  return svg.slice(a, b < 0 ? undefined : b)
}
const fills = (part: string): Set<string> =>
  new Set([...part.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]!).filter((f) => f !== 'none'))

describe('Cath is illustrated (plan item 442)', () => {
  for (const outfit of ['field', 'market', 'wax', 'pinny', 'gown', 'trench'] as CathOutfit[]) {
    const svg = cathSvg({ framing: 'full', outfit })
    it(`her hair has three or more fills (${outfit})`, () => {
      const hair = new Set([...fills(section(svg, 'cath-hair-back', 'cath-body')), ...fills(section(svg, 'cath-hair-front', 'cath-arms'))])
      expect(hair.size, [...hair].join(' ')).toBeGreaterThanOrEqual(3)
    })
    it(`her jacket has three or more fills (${outfit})`, () => {
      const body = fills(section(svg, 'cath-body', 'cath-head'))
      expect(body.size, [...body].join(' ')).toBeGreaterThanOrEqual(3)
    })
  }
  // Plan item 808: a block heel under each boot, a pointed toe and the arch lifted off the ground between them.
  it('her standing boots have a heel, a sole and a polish highlight', () => {
    const lower = section(cathSvg({ framing: 'full' }), 'cath-lower', 'cath-hair-back')
    expect(lower).toMatch(/M185 870 L196 870 L196 880 L185 880 Z/)
    expect(lower).toMatch(/L184 870 Q172 869 160 875 L132 878/)
    // (plan item 886: the free boot is drawn twice, in the free leg's shin and thigh copies, each clipped at the knee)
    expect(new Set(lower.match(/<ellipse[^>]+fill="#ffffff" opacity="0\.4"\/>/g)).size).toBe(2)
  })
})

describe('her hands are groomed (plan item 442)', () => {
  // Slice 15: the resting hand shows its back, so its four fingers carry nails too.
  it('the pointing hand and the folded hands show lacquered nails; the palm-out wave (its free hand in her pocket) and a gloved hand none', () => {
    expect(cathSvg({ framing: 'half', pose: 'point' }).match(/class="cath-nail"/g)?.length).toBe(1)
    expect(cathSvg({ framing: 'half', pose: 'clasped' }).match(/class="cath-nail"/g)?.length).toBe(8)
    expect(cathSvg({ framing: 'half', pose: 'wave' })).not.toContain('cath-nail')
    expect(cathSvg({ framing: 'half', pose: 'point', outfit: 'trench' })).not.toContain('cath-nail')
  })
})
