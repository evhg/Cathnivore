import { expect, test } from '@playwright/test'

// Plan item 723: the route reads on the dry board before any water runs. Plan item 816 (was item 783's pale clay with
// an ink edge, which read as logs): the dry ditch is a cut-earth trench whose dark bed stands 3:1 or more off its
// tile's face (the bed's median along its axis from shot pixels; the face read with the channels hidden), the trench
// 6 px+ across on a phone, and every dry field shows its wilted crop.
for (const [name, size] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]] as const) {
  test(`the dry route is a trench with a dark bed you can trace (${name})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'site-desktop', 'sets its own viewport; one run is enough')
    await page.setViewportSize(size)
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
    await page.goto('/runnel/?nohelp&sky=noon,clear')
    await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' })
    await page.waitForTimeout(300)
    const full = (await page.screenshot()).toString('base64')
    const strip = await page.addStyleTag({ content: '#board .tiles .piece, #board .tiles .pin { visibility: hidden !important; }' })
    const plain = (await page.screenshot()).toString('base64')
    await strip.evaluate((n) => (n as Element).remove())
    const r = await page.evaluate(async ([full, plain]) => {
      const load = async (s: string) => {
        const i = new Image()
        i.src = `data:image/png;base64,${s}`
        await i.decode()
        const c = document.createElement('canvas')
        c.width = i.width
        c.height = i.height
        const x = c.getContext('2d')!
        x.drawImage(i, 0, 0)
        return x.getImageData(0, 0, c.width, c.height)
      }
      const F = await load(full)
      const P = await load(plain)
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const k = F.width / innerWidth
      const L = (d: ImageData, x: number, y: number) => {
        const i = (Math.round(y * k) * d.width + Math.round(x * k)) * 4
        return 0.2126 * lin(d.data[i]!) + 0.7152 * lin(d.data[i + 1]!) + 0.0722 * lin(d.data[i + 2]!)
      }
      const cr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const okL = (d: ImageData, x: number, y: number) => {
        const i = (Math.round(y * k) * d.width + Math.round(x * k)) * 4
        const [r, g, b] = [lin(d.data[i]!), lin(d.data[i + 1]!), lin(d.data[i + 2]!)]
        const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
        const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
        const ss = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        return 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * ss
      }
      const floor: number[] = []
      const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!
      const tiles: number[] = []
      const widths: number[] = []
      for (const g of document.querySelectorAll<SVGGElement>('#board .tiles > g.cell:not(.stone):not(.wet)')) {
        const t = g.querySelector<SVGPolygonElement>('.tile')!
        const bb = t.getBoundingClientRect()
        const cx = bb.x + bb.width / 2
        const cy = bb.y + bb.height / 2
        const corners = [...Array(t.points.numberOfItems).keys()].map((i) => t.points.getItem(i).matrixTransform(t.getScreenCTM()!))
        const face = med(corners.map((q) => L(P, cx + (q.x - cx) * 0.6, cy + (q.y - cy) * 0.6)))
        let best = 0
        for (const bed of g.querySelectorAll<SVGLineElement>('line.groove-bed')) {
          const b2 = bed.getBoundingClientRect()
          // (plan item 747: a field's ditch starts at its plot's rim, so the box centre is (s + e) / 2 out)
          const rho = Math.hypot(bed.x1.baseVal.value, bed.y1.baseVal.value) / Math.hypot(bed.x2.baseVal.value, bed.y2.baseVal.value)
          const k1 = 2 / (1 + rho)
          const ex = cx + k1 * (b2.x + b2.width / 2 - cx)
          const ey = cy + k1 * (b2.y + b2.height / 2 - cy)
          const bed816: number[] = []
          for (let f0 = 0.4; f0 <= 0.75; f0 += 0.05) {
            const f = rho + (1 - rho) * f0
            bed816.push(L(F, cx + (ex - cx) * f, cy + (ey - cy) * f))
          }
          best = Math.max(best, cr(med(bed816), face))
          for (let f0 = 0.4; f0 <= 0.75; f0 += 0.05) {
            const f = rho + (1 - rho) * f0
            floor.push(okL(F, cx + (ex - cx) * f, cy + (ey - cy) * f))
          }
          const m = bed.getScreenCTM()!
          widths.push(parseFloat(getComputedStyle(bed).strokeWidth) * Math.hypot(m.a, m.b))
        }
        if (g.querySelector('.groove-bed')) tiles.push(best)
      }
      const fields = [...document.querySelectorAll<SVGGElement>('#board .tiles > g.cell.field:not(.wet):not(.reservoir)')]
      const wilted = fields.filter((f) => {
        const w = f.dataset.crop === 'wilted' ? f.querySelector<SVGGraphicsElement>('.field-plot .crop') : null
        return w && getComputedStyle(w).visibility !== 'hidden' && Number(getComputedStyle(w).opacity) > 0.5 && w.getBoundingClientRect().width > 0
      })
      // Plan item 793: the ditch's inked edge across, as a share of the tile across its flats (SVG units)
      const tile = document.querySelector<SVGPolygonElement>('#board .tiles > g.cell .tile')!.getBBox()
      const cut = document.querySelector<SVGLineElement>('#board .tiles > g.cell:not(.wet) line.groove-cut')!
      const share = parseFloat(getComputedStyle(cut).strokeWidth) / Math.min(tile.width, tile.height)
      return { n: tiles.length, worst: Math.min(...tiles), median: med(tiles), width: Math.min(...widths), fields: fields.length, wilted: wilted.length, floor: floor.reduce((a, b) => a + b, 0) / floor.length, share }
    }, [full, plain] as const)
    expect(r.n).toBeGreaterThan(5)
    expect(r.worst, `the weakest ditch bed vs its tile (median ${r.median.toFixed(2)})`).toBeGreaterThanOrEqual(3)
    // (plan item 816: the bed is dark earth, not item 783's pale clay)
    if (name === 'D') expect(r.floor, 'the dry bed\'s mean OKLab L').toBeLessThanOrEqual(0.5)
    expect(r.width, 'the trench floor across, px').toBeGreaterThanOrEqual(6)
    expect(r.share, 'the ditch across, share of the tile').toBeLessThanOrEqual(name === 'D' ? 0.3 : 0.4)
    expect(r.fields).toBeGreaterThan(0)
    expect(r.wilted, 'a wilted crop on every dry field').toBe(r.fields)
  })
}
