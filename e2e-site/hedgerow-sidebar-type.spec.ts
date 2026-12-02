import { expect, test } from '@playwright/test'

// Plan item 803: the D sidebar's type scale. At 1440x900 no text in the side column or the tray under it is set
// under 13 px, and the column fits its foot without scrolling, on an act 2, act 3 and act 4 level (the rack's
// seed count grows with the act). 2D: the column is the same DOM in 3D.
test.skip(({ hasTouch }) => hasTouch, 'desktop column')

for (const level of [27, 40, 60]) {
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
