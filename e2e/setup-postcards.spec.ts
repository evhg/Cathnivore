import { expect, test } from '@playwright/test'

// Plan item 972 (slice 1): at D each map is a postcard (its board's silhouette, name and regions), 90 px wide or more,
// the chosen one franked with a postmark (shape as well as colour), picked from the keyboard; each mode is its place
// setting over its name on one line.
for (const [w, h] of [
  [1440, 900],
  [1280, 800],
] as const)
  test(`desktop Setup at ${w}x${h}: map postcards and one-line mode cards, all from the keyboard`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'the desktop layout')
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
    const tiles = page.locator('.layout-tile')
    await expect(tiles).toHaveCount(3)
    for (const t of await tiles.all()) {
      const b = (await t.boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(90)
      // the name keeps one line and the card holds its words
      const fit = await t.evaluate((el) => {
        const name = el.querySelector('.layout-name')!
        const r = el.getBoundingClientRect()
        const inside = [...el.querySelectorAll('.layout-name, .layout-facts > span')].every((s) => { const q = s.getBoundingClientRect(); return q.right <= r.right + 1 && q.left >= r.left - 1 })
        return { lines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight)), inside }
      })
      expect(fit.lines).toBe(1)
      expect(fit.inside).toBe(true)
    }
    await expect(tiles.nth(2).locator('.layout-facts')).toContainText('2 bridges')
    const franked = () => tiles.evaluateAll((ts) => ts.map((t) => Number(getComputedStyle(t.querySelector('.layout-postmark')!).opacity) > 0.9))
    await expect.poll(franked).toEqual([true, false, false])
    // keyboard: focus the chosen map's radio and arrow to the next
    await page.getByRole('radio', { name: /The Ring/ }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: /The Long Coast/ })).toBeChecked()
    await expect.poll(franked).toEqual([false, true, false])
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: /The Delta/ })).toBeChecked()
    // the mode cards: one line each, picked from the keyboard
    for (const word of await page.locator('[data-place-card] .place-word').all()) {
      const lines = await word.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
      expect(lines).toBe(1)
    }
    await page.getByRole('radio', { name: /Solo/ }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: /Hot-seat/ })).toBeChecked()
  })
