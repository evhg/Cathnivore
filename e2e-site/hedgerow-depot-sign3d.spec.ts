import { expect, test } from '@playwright/test'

// Plan item 916: in 3D too, Hollowell's depot count is its glossy signage: a white plastic panel with the brand's
// orange band on top, the count in the corporation's ink and its word in the teal (4.5:1+ on the panel's darker
// foot). Docked on its depot it is no wider than the depot plus 20% (on a phone the town's tag stands over the
// count); a depot past the frame's side has a 44 px+ chip at that edge with an orange chevron pointing out to it.
type Frame = { w: number; h: number; depots: Array<{ box: [number, number, number, number]; inside: number }> }
type HG = { frame3d(): Frame | null }

function lum(c: string): number {
  const m = c.match(/[\d.]+/g)!.map(Number)
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(m[0]! / 255) + 0.7152 * lin(m[1]! / 255) + 0.0722 * lin(m[2]! / 255)
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

for (const level of [27, 34]) {
  test(`Hollowell's 3D depot signs: white plastic, readable, depot-sized, pointed to off screen (level ${level})`, async ({ page }) => {
    test.setTimeout(180_000)
    const vp = page.viewportSize()!
    await page.goto('/hedgerow/?sandbox=1')
    await page.evaluate((l) => {
      const stars: Record<string, number> = {}
      for (let i = 1; i < l; i++) stars[String(i)] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
    }, level)
    await page.goto(`/hedgerow/?sandbox=1&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow3d?: { cath?: unknown } }).hedgerow3d?.cath, null, { timeout: 120_000 })
    await expect.poll(() => page.locator('.gate-plate[data-on-depot], .gate-plate[data-off]').count(), { timeout: 60_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(2500)
    const f = (await page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.frame3d()))!
    const plates = await page.locator('.gate-plate[data-on-depot]:not([hidden]), .gate-plate[data-off]:not([hidden])').evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e)
        const n = e.querySelector('.gate-plate-n')
        const w = e.querySelector('.gate-plate-what')
        const before = getComputedStyle(e, '::before')
        return {
          lane: Number((e as HTMLElement).dataset.lane ?? 0),
          off: (e as HTMLElement).dataset.off ?? null,
          r: e.getBoundingClientRect().toJSON() as DOMRect,
          band: cs.borderTopColor,
          bandW: parseFloat(cs.borderTopWidth),
          foot: getComputedStyle(document.documentElement).getPropertyValue('--plastic-shade').trim(),
          n: n ? getComputedStyle(n).color : null,
          what: w ? getComputedStyle(w).color : null,
          chevron: before.borderLeftColor + '|' + before.borderRightColor,
        }
      }),
    )
    await page.screenshot({ path: `e2e/screenshots/hedge-sign3d-l${level}-${vp.width < 600 ? 'P' : 'D'}.png` })
    expect(plates.length).toBeGreaterThan(0)
    for (const p of plates) {
      const tag = `${level} lane ${p.lane} ${p.off ?? 'docked'} ${JSON.stringify(p.r)}`
      // The brand's orange band along the top.
      expect(p.band, tag).toBe('rgb(239, 122, 42)')
      expect(p.bandW, tag).toBeGreaterThanOrEqual(3)
      // The panel's darker foot, as rgb for the ratio.
      const foot = await page.evaluate((hex) => {
        const d = document.createElement('i')
        d.style.color = hex
        document.body.append(d)
        const c = getComputedStyle(d).color
        d.remove()
        return c
      }, p.foot)
      expect(ratio(p.n!, foot), tag).toBeGreaterThanOrEqual(4.5)
      expect(ratio(p.what!, foot), tag).toBeGreaterThanOrEqual(4.5)
      if (p.off) {
        expect(p.r.height, tag).toBeGreaterThanOrEqual(44)
        expect(p.chevron, tag).toContain('rgb(239, 122, 42)')
      } else {
        const d = f.depots[p.lane]
        expect(d, tag).toBeTruthy()
        expect(p.r.width, `${tag} vs depot ${JSON.stringify(d!.box)}`).toBeLessThanOrEqual((d!.box[2] - d!.box[0]) * 1.2 + 1)
      }
    }
  })
}
