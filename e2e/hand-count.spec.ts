import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 895: on an upright phone the hand says how much of it is in view ('3–5 of 6 · 8 not yet'), and its arrows
// reach every hand card in turn: each comes whole into the screen, none rests cut. Plan item 997: the words are for a
// screen reader and the arrows are tabs on the row's edges, each shown only while there is a page that way, and nothing
// of the pager lies in the band between the counter and the hand.
test('the phone hand counts its cards and its arrows reach every one', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone hand')
  test.setTimeout(90_000)
  for (const [width, height] of [[390, 844], [360, 780]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    const plate = page.getByTestId('hand-count')
    await expect(plate).not.toHaveAttribute('hidden')
    await page.waitForTimeout(800)
    const total = await page.locator('.action-tray .actions > .action-item[data-hand-card]').count()
    await expect(plate.locator('.hand-count-hand')).toHaveText(new RegExp(`of ${total}$`))
    // each shown tab lies on the screen, beside the hand's cards (not above them), and is a thumb's height
    const hand = (await page.locator('.action-tray .actions').boundingBox())!
    const tabs = await plate.locator('.hand-count-step').evaluateAll((es) =>
      es.map((e) => {
        const r = e.getBoundingClientRect()
        const a = getComputedStyle(e, '::after')
        // its touch target: the tab and its ::after reach
        const reach = r.height - Math.min(0, parseFloat(a.top) || 0)
        return { shown: getComputedStyle(e).visibility !== 'hidden', disabled: (e as HTMLButtonElement).disabled, reach, left: r.left, right: r.right, top: r.top, bottom: r.bottom }
      }),
    )
    expect(tabs.some((t) => t.shown), 'a tab shows while the hand runs past the screen').toBe(true)
    for (const t of tabs) {
      expect(t.shown, 'a tab shows only while it can page').toBe(!t.disabled)
      if (!t.shown) continue
      expect(t.left, 'tab inside left').toBeGreaterThanOrEqual(0)
      expect(t.right, 'tab inside right').toBeLessThanOrEqual(width)
      expect(t.top, 'tab beside the cards').toBeGreaterThanOrEqual(hand.y)
      expect(t.bottom, 'tab beside the cards').toBeLessThanOrEqual(hand.y + hand.height)
      expect(t.reach, 'a thumb-high target').toBeGreaterThanOrEqual(44)
    }
    const seen = new Set<number>()
    const look = async () => {
      const m = await page.evaluate(() => {
        const row = document.querySelector('.action-tray .actions')!.getBoundingClientRect()
        return [...document.querySelectorAll('.action-tray .actions > .action-item[data-hand-card]')].map((c, i) => {
          const r = c.getBoundingClientRect()
          return { i, whole: r.left >= row.left - 3 && r.right <= row.right + 3, cut: c.hasAttribute('data-cut-right') }
        })
      })
      for (const c of m) if (c.whole && !c.cut) seen.add(c.i)
    }
    // back to the hand's start, then forward a page at a time
    const back = plate.locator('[aria-label="Earlier cards"]')
    for (let k = 0; k < 8 && (await back.isEnabled()); k++) {
      await back.click()
      await page.waitForTimeout(500)
    }
    await look()
    const on = plate.locator('[aria-label="More cards"]')
    for (let k = 0; k < 10 && seen.size < total; k++) {
      if (!(await on.isEnabled())) break
      await on.click()
      await page.waitForTimeout(500)
      await look()
    }
    expect([...seen].sort((a, b) => a - b), `${width}: every hand card came whole into view`).toEqual([...Array(total).keys()])
    // at rest nothing is cut by the screen: a card past the edge turns face down (item 287), the plate counts it
    const cutFaceUp = await page.evaluate(() =>
      [...document.querySelectorAll('.action-tray .actions > .action-item')].filter((c) => {
        const r = c.getBoundingClientRect()
        return r.width > 0 && r.left < innerWidth && r.right > innerWidth + 3 && !c.hasAttribute('data-cut-right')
      }).length,
    )
    expect(cutFaceUp, `${width}: face-up cards cut by the right edge`).toBe(0)
  }
})
