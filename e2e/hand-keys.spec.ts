import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 787: at D Left and Right step through the hand on the table, and the focused card is picked up (risen).
for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }])
  test(`at ${vp.width}x${vp.height} arrow keys move through the desktop hand and the focused card rises`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'the desktop hand')
    await page.setViewportSize(vp)
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '21')
    await page.getByRole('button', { name: 'Start' }).click()
    const cards = page.locator('.table-hand .action-item > button:first-child:not(:disabled)')
    await expect(cards.first()).toBeVisible()
    await page.mouse.move(5, 5)
    await page.waitForTimeout(700) // the deal
    const n = await cards.count()
    expect(n).toBeGreaterThanOrEqual(4)
    await cards.nth(1).focus()
    const focused = () => page.evaluate(() => {
      const all = [...document.querySelectorAll('.table-hand .action-item > button:first-child:not(:disabled)')]
      return all.indexOf(document.activeElement as Element)
    })
    for (const [key, want] of [['ArrowRight', 2], ['ArrowRight', 3], ['ArrowLeft', 2]] as const) {
      await page.keyboard.press(key)
      expect(await focused()).toBe(want)
      // the held card: lifted out of the fan (its transform moves it up from its resting foot)
      await expect.poll(() => page.evaluate(() => {
        const card = document.activeElement!.closest<HTMLElement>('.action-item')!
        return new DOMMatrix(getComputedStyle(card).transform).m42
      })).toBeLessThan(0)
    }
  })
