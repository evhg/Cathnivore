import { test, expect } from '@playwright/test'

// Plan item 885: each region Hollowell holds stays its own country under the glass: the mean colour of every
// pair of neighbouring held regions differs by dE >= 12 (OKLab x 100), light and dark, fresh and after chapter 1.
const KEY = 'cathnivore:campaign:v1'
const AXIAL: Record<string, [number, number]> = { highmoor: [0, -1], saltmarsh: [1, -1], brindleHills: [-1, 0], kingsmarket: [0, 0], rivermead: [1, 0], oakvale: [-1, 1], shingleBay: [0, 1] }
const NEAR = new Set(['1,0', '-1,0', '0,1', '0,-1', '1,-1', '-1,1'])

for (const scheme of ['light', 'dark'] as const) {
  for (const [save, completed] of [['fresh', []], ['ch1', ['fresh-meat']]] as const) {
    test(`held regions read as their own countries (${scheme}, ${save})`, async ({ page }, info) => {
      test.skip(info.project.name !== 'phone' && info.project.name !== 'desktop-chromium')
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.addInitScript(([k, c]) => localStorage.setItem(k as string, JSON.stringify({ version: 1, completed: c, tutorialDone: true })), [KEY, completed] as const)
      await page.goto('/')
      await page.getByRole('button', { name: 'Campaign' }).click()
      await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'done')
      // the pointer off the chapters, so the map is at rest (item 1007 veils the land a pointed chapter doesn't play on)
      await page.mouse.move(1, 1)
      await expect(page.locator('.cmp-map')).not.toHaveAttribute('data-chosen', 'true')
      // only the tiles (land, tint and glass): names, landmarks, pins and roads hidden
      await page.addStyleTag({ content: '.cmp-map-svg > :not([data-region]):not(defs) { visibility: hidden !important; } .cmp-map-svg * { transition: none !important; animation: none !important; }' })
      await page.waitForTimeout(300)
      const svg = (await page.locator('.cmp-map-svg').boundingBox())!
      const regions = await page.locator('.cmp-map [data-region]').evaluateAll((els) =>
        els.map((e) => {
          const r = e.querySelector('.cmp-map-ground')!.getBoundingClientRect()
          return { id: (e as HTMLElement).dataset.region!, held: (e as HTMLElement).dataset.liberated !== 'true', box: [r.left + r.width * 0.25, r.top + r.height * 0.25, r.width * 0.5, r.height * 0.5] }
        }),
      )
      const png = (await page.screenshot({ clip: svg })).toString('base64')
      const labs = await page.evaluate(
        async ([b64, regions, ox, oy]) => {
          const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
          const c = new OffscreenCanvas(bm.width, bm.height)
          const g = c.getContext('2d')!
          g.drawImage(bm, 0, 0)
          const d = g.getImageData(0, 0, bm.width, bm.height).data
          const sx = devicePixelRatio
          const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          const ok = (r: number, gg: number, b: number) => {
            const [R, G, B] = [lin(r), lin(gg), lin(b)]
            const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
            const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
            const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
            return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s].map((x) => x * 100)
          }
          const out: Record<string, number[]> = {}
          for (const r of regions) {
            const [x0, y0, w, h] = [(r.box[0]! - ox) * sx, (r.box[1]! - oy) * sx, r.box[2]! * sx, r.box[3]! * sx]
            let acc = [0, 0, 0]
            let k = 0
            for (let y = Math.round(y0); y < y0 + h; y += 2)
              for (let x = Math.round(x0); x < x0 + w; x += 2) {
                const i = (y * bm.width + x) * 4
                const o = ok(d[i]!, d[i + 1]!, d[i + 2]!)
                acc = acc.map((a, j) => a + o[j]!)
                k++
              }
            out[r.id] = acc.map((a) => a / k)
          }
          return out
        },
        [png, regions, svg.x, svg.y] as const,
      )
      const held = regions.filter((r) => r.held).map((r) => r.id)
      const pairs: string[] = []
      for (const a of held)
        for (const b of held) {
          if (a >= b || !NEAR.has(`${AXIAL[b]![0] - AXIAL[a]![0]},${AXIAL[b]![1] - AXIAL[a]![1]}`)) continue
          const dE = Math.hypot(...labs[a]!.map((v, j) => v - labs[b]![j]!))
          pairs.push(`${a}/${b} ${dE.toFixed(1)}`)
          expect(dE, `${a} against ${b}`).toBeGreaterThanOrEqual(12)
        }
      expect(pairs.length).toBeGreaterThan(4)
    })
  }
}
