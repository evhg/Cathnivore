import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 787: the phone's hand opens scrolled to Cath's pick, so cards lie past both edges (seed 13: Sell and four
// Buys to the left, the not-yet strips to the right). Each side says how many with a count tab ('‹ 5 more', '5 more ›')
// hanging from the bar's lip, and neither tab meets a card. Plan item 800: the tabs gave way to cards peeking at both edges.
for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }])
  test(`at ${vp.width}x${vp.height} the phone hand shows cards peeking past both edges and says how many`, async ({ page }, info) => {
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
    // Plan item 800: no count tabs; the card before the first whole one peeks at the left (and one at the right), and
    // the counts are the row's description for screen readers.
    const m = await page.evaluate(() => {
      const row = document.querySelector('[data-hand-card]')!.parentElement!
      const well = row.parentElement!
      const tab = (pe: string) => {
        const cs = getComputedStyle(well, pe)
        return cs.content !== 'none' && cs.display !== 'none' && /more/.test(cs.content)
      }
      const box = row.getBoundingClientRect()
      const cards = [...row.querySelectorAll<HTMLElement>(':scope > .action-item')].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0)
      const peekL = Math.max(0, ...cards.filter((r) => r.left < box.left && r.right > box.left).map((r) => r.right - box.left))
      const peekR = Math.max(0, ...cards.filter((r) => r.right > box.right && r.left < box.right).map((r) => box.right - r.left))
      const shown = cards.filter((r) => r.right > box.left + 8 && r.left < box.right - 8).length
      return { tabs: tab('::after') || tab('::before'), peekL, peekR, shown, said: row.getAttribute('aria-description') ?? '' }
    })
    expect(m.tabs).toBe(false)
    expect(m.peekL).toBeGreaterThanOrEqual(12)
    expect(m.peekR).toBeGreaterThanOrEqual(12)
    expect(m.shown).toBeGreaterThanOrEqual(5)
    expect(m.said).toMatch(/\d+ more cards? to the left, \d+ more cards? to the right/)
  })
