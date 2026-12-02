import { expect, test } from '@playwright/test'

// Plan item 803: the D sidebar's type scale. At 1440x900 no text in the side column or the tray under it is set
// under 13 px, and the column fits its foot without scrolling, on an act 2, 3, 4 and 5 level (the rack's
// seed count grows with the act). 2D: the column is the same DOM in 3D.
test.skip(({ hasTouch }) => hasTouch, 'desktop column')

for (const level of [27, 40, 60, 99]) {
  test(`level ${level}: no sidebar text under 13 px, and the column does not scroll (plan item 803)`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/hedgerow/?2d')
    await page.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { [l]: true } })), level)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
    await page.waitForTimeout(1200)
    const r = await page.evaluate(() => {
      const small: string[] = []
      const roots = [...document.querySelectorAll<HTMLElement>('.play #panel, .play .controls')]
      for (const root of roots) {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        let n: Node | null
        while ((n = walk.nextNode())) {
          const t = n.textContent?.trim()
          const el = n.parentElement
          if (!t || !el) continue
          const box = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          // (screen-reader-only text is clipped to a pixel; it is never seen)
          if (box.width <= 1 || box.height <= 1 || cs.visibility === 'hidden' || el.closest('[hidden], .sr-only')) continue
          if (parseFloat(cs.fontSize) < 12.95) small.push(`${cs.fontSize} ${el.className} "${t.slice(0, 20)}"`)
        }
      }
      const panel = document.querySelector<HTMLElement>('.play #panel')!
      return { roots: roots.length, small, scroll: panel.scrollHeight - panel.clientHeight }
    })
    expect(r.roots).toBe(2)
    expect(r.small).toEqual([])
    expect(r.scroll).toBeLessThanOrEqual(1)
  })
}

// Plan item 803: in the dark theme the labels on fixed fills keep 4.5:1 against their own fill: the twist tags on
// orange, the brass round pennants, the For stickers on green (all read cream-on-light or dark-on-dark before).
test('dark theme: twist tags, round pennants and For stickers keep 4.5:1 on their fills (plan item 803)', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/hedgerow/?2d')
  await page.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { 27: true, 60: true } })))
  const low: string[] = []
  let seen = 0
  for (const level of [27, 60]) {
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
    await page.waitForTimeout(1200)
    const r = await page.evaluate(() => {
      const rgb = (s: string) => {
        const m = (s.match(/[\d.]+/g) ?? []).map(Number)
        return s.startsWith('color(') ? m.slice(0, 3).map((v) => v * 255) : m.slice(0, 3)
      }
      const lum = (c: number[]) => c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i]!, 0)
      const out: string[] = []
      const els = [...document.querySelectorAll<HTMLElement>('.play #panel :is(.tag.twist, .tray-answers, [data-flag])')].filter((e) => e.getClientRects().length)
      for (const el of els) {
        const cs = getComputedStyle(el)
        const a = lum(rgb(cs.color))
        const b = lum(rgb(cs.backgroundColor))
        const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        if (cr < 4.5) out.push(`${el.className} "${el.textContent?.trim().slice(0, 16)}" ${cr.toFixed(2)}`)
      }
      return { n: els.length, out }
    })
    seen += r.n
    low.push(...r.out)
  }
  expect(seen).toBeGreaterThan(4)
  expect(low).toEqual([])
})
