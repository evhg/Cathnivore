import { expect, test } from '@playwright/test'

// Plan item 852: on a phone the work is above the fold. At 390x844 the portfolio's first print and its name plate
// lie wholly on the first screen and the second print's top shows (all four plates do now); on /games/ all four games'
// names are on screen without scrolling.

test.describe('the work above the fold (phone)', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 600, 'phone only')

  test('portfolio: the prints and their name plates on the first screen', async ({ page }) => {
    await page.goto('/')
    // after the prints' rise
    await page.waitForTimeout(2300)
    const h = page.viewportSize()!.height
    const cards = await page.locator('.hero-show .show-card').evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect()
      const l = e.querySelector('.show-label')!.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, labelBottom: l.bottom, labelTop: l.top }
    }))
    expect(cards.length).toBe(4)
    expect(cards[0]!.bottom).toBeLessThanOrEqual(h)
    expect(cards[0]!.labelBottom).toBeLessThanOrEqual(h)
    expect(cards[1]!.top).toBeLessThan(h)
    // every name plate whole on the first screen
    for (const c of cards) expect(c.labelBottom).toBeLessThanOrEqual(h)
  })

  test('/games/: all four game names on the first screen', async ({ page }) => {
    await page.goto('/games/')
    await page.waitForTimeout(1500)
    const h = page.viewportSize()!.height
    const logos = await page.locator('.hero-games .hero-game-logo').evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, text: e.textContent }
    }))
    expect(logos.map((l) => l.text)).toEqual(['Cathnivore', 'Runnel', 'Hedgerow', 'NIGHT SHIFT'])
    for (const l of logos) {
      expect(l.top).toBeGreaterThanOrEqual(0)
      expect(l.bottom).toBeLessThanOrEqual(h)
    }
  })
})
