import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 902: on a phone hand card the scene's subject (the drawing after its land wash) stands clear of the
// window's price chip, 'i', family seal and Cath's leaf. Before, the 'i' sat at the window's mid-height and the
// subject was centred under the chip: at 360 px an Improvement's picture was 0-5% visible. Each card's subject box
// is now 55%+ uncovered (most 60-80%; a tight 360 px Improvement with a struck-out event price is the floor: its sale
// tag and 'i' were compacted for it).
for (const [w, h] of [[390, 844], [360, 780]] as const)
  for (const seed of ['4', '13'])
    test(`the phone hand's pictures show past their chips at ${w}x${h} (seed ${seed})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'phone', 'the phone counter')
      await page.setViewportSize({ width: w, height: h })
      await page.goto('/')
      await page.getByText('Quick Game').click()
      await fillSeed(page, seed)
      await page.getByRole('button', { name: 'Start' }).click()
      await page.locator('.game').waitFor()
      await page.waitForTimeout(1500)
      const cards = await page.evaluate(() =>
        [...document.querySelectorAll('.action-tray .actions > .action-item')].flatMap((c) => {
          const art = c.querySelector<SVGSVGElement>('svg.action-art[data-scene]')
          if (!art) return []
          const win = art.getBoundingClientRect()
          let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity]
          const take = (k: Element) => {
            const q = k.getBoundingClientRect()
            if (!q.width) return
            // a shape as wide as the window is land (an Improvement's vignette carries its own band of ground)
            if (q.width > win.width * 0.9) return [...k.children].forEach(take)
            ;[l, t, r, b] = [Math.min(l, q.left), Math.min(t, q.top), Math.max(r, q.right), Math.max(b, q.bottom)]
          }
          ;[...art.children].slice(7).forEach(take)
          ;[l, t, r, b] = [Math.max(l, win.left), Math.max(t, win.top), Math.min(r, win.right), Math.min(b, win.bottom)]
          const covers = [...c.querySelectorAll('.action-cost, .tooltip-trigger, .action-seal, .suggest-leaf')]
            .map((e) => e.getBoundingClientRect())
            .filter((q) => q.width)
          let n = 0
          let hit = 0
          for (let x = l + 1; x < r; x += 2)
            for (let y = t + 1; y < b; y += 2) {
              n++
              if (covers.some((q) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom)) hit++
            }
          return [{ name: (c.querySelector('.action-label')?.textContent ?? '').trim(), free: n ? Math.round((1 - hit / n) * 100) : 0 }]
        }),
      )
      expect(cards.length).toBeGreaterThan(4)
      expect(cards.filter((c) => c.free < 55)).toEqual([])
    })

// Plan item 902: on a 360-375 px phone Sell's 1-2-3 coins cut 7 px into its name; its window is shorter there.
for (const [w, h] of [[360, 780], [375, 667], [390, 844]] as const)
  test(`Sell's name stands clear of its 1-2-3 coins at ${w}x${h}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'the phone counter')
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    const sell = page.locator('.action-tray .actions > .action-item.action-sell')
    await sell.locator('.sell-count').waitFor()
    await page.waitForTimeout(1200)
    const gap = await sell.evaluate((c) => c.querySelector('.sell-count')!.getBoundingClientRect().top - c.querySelector('.action-label')!.getBoundingClientRect().bottom)
    expect(gap).toBeGreaterThanOrEqual(0)
  })
