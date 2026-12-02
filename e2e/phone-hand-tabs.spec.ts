import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 787: the phone's hand opens scrolled to Cath's pick, so cards lie past both edges (seed 13: Sell and four
// Buys to the left, the not-yet strips to the right). Each side says how many with a count tab ('‹ 5 more', '5 more ›')
// hanging from the bar's lip, and neither tab meets a card.
for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }])
  test(`at ${vp.width}x${vp.height} the phone hand counts the cards past both edges, clear of the cards`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the phone hand')
    await page.setViewportSize(vp)
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '13')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('[data-hand-card]').first().waitFor()
    // (the row smooth-scrolls to Cath's card after the deal)
    await expect.poll(() => page.evaluate(() => document.querySelector('[data-hand-card]')!.parentElement!.dataset.moreLeft ?? ''), { timeout: 5000 }).not.toBe('')
    await page.waitForTimeout(400)
    const m = await page.evaluate(() => {
      const row = document.querySelector('[data-hand-card]')!.parentElement!
      const well = row.parentElement!
      const wr = well.getBoundingClientRect()
      const tab = (pe: string) => {
        const cs = getComputedStyle(well, pe)
        if (cs.content === 'none' || cs.display === 'none') return null
        const w = parseFloat(cs.width)
        const h = parseFloat(cs.height)
        const l = cs.left === 'auto' ? wr.right - parseFloat(cs.right) - w : wr.left + parseFloat(cs.left)
        const t = cs.top === 'auto' ? wr.bottom - parseFloat(cs.bottom) - h : wr.top + parseFloat(cs.top)
        return { text: cs.content, l, r: l + w, t, b: t + h }
      }
      const cards = [...row.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.right > 0 && r.left < innerWidth)
      const meets = (p: ReturnType<typeof tab>) => !!p && cards.some((r) => p.l < r.right && p.r > r.left && p.t < r.bottom && p.b > r.top)
      const left = tab('::after')
      const right = tab('::before')
      return { left, right, leftMeets: meets(left), rightMeets: meets(right), inView: !!left && left.l >= 0 && left.t >= 0 }
    })
    expect(m.left?.text).toMatch(/‹\s+\d\+? more/)
    expect(m.right?.text).toMatch(/\d\+? more ›/)
    expect(m.inView).toBe(true)
    expect(m.leftMeets).toBe(false)
    expect(m.rightMeets).toBe(false)
  })
