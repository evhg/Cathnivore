import { test, expect } from '@playwright/test'

// Plan item 967: on a phone the six chapters are a deck of postcards under the atlas: each card 280 px or more across
// with its print 280x110 or more across the top and its number as a stamp, the next card peeking 24-48 px; a swipe or
// the arrow keys step the deck and the atlas picks the card's stop within 250 ms; Start whole above y 830 at 390x844
// with no page scroll; locked chapters stay sealed.
const KEY = 'cathnivore:campaign:v1'

test('the phone campaign is a deck of postcards that a swipe and the arrow keys step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const open = page.locator('.cmp-stop.is-open')
  await expect(open).toHaveAttribute('data-chapter', 'word-of-mouth')
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const card = document.querySelector('.cmp-stop.is-open .cmp-card')!.getBoundingClientRect()
    const art = document.querySelector('.cmp-stop.is-open .cmp-vignette')!.getBoundingClientRect()
    const cta = document.querySelector('.cmp-stop.is-open .cmp-cta')!.getBoundingClientRect()
    const title = parseFloat(getComputedStyle(document.querySelector('.cmp-stop.is-open .cmp-title')!).fontSize)
    const goal = parseFloat(getComputedStyle(document.querySelector('.cmp-stop.is-open .chapter-goal')!).fontSize)
    const next = [...document.querySelectorAll('.cmp-path > .cmp-stop')].map((s) => s.getBoundingClientRect()).find((r) => r.left > card.right - 1)
    return { w: card.width, art: [art.width, art.height], foot: cta.bottom, title, goal, peek: next ? innerWidth - next.left : 0, scroll: document.scrollingElement!.scrollHeight - innerHeight }
  })
  expect(m.w).toBeGreaterThanOrEqual(280)
  expect(m.art[0]).toBeGreaterThanOrEqual(280)
  expect(m.art[1]).toBeGreaterThanOrEqual(110)
  expect(m.title).toBeGreaterThanOrEqual(22)
  expect(m.goal).toBeGreaterThanOrEqual(14)
  expect(m.peek).toBeGreaterThanOrEqual(24)
  expect(m.peek).toBeLessThanOrEqual(48)
  expect(m.foot).toBeLessThanOrEqual(830)
  expect(m.scroll).toBeLessThanOrEqual(0)
  await expect(page.locator('.cmp-tab')).toHaveCount(0)
  // locked chapters stay sealed (chapters 3-6 on this save)
  await expect(page.locator('.cmp-card.chapter-locked')).toHaveCount(4)

  // a swipe to the next card opens it, and the atlas picks its stop within 250 ms
  await page.locator('.cmp-path').evaluate((list) => {
    const step = (list.firstElementChild as HTMLElement).offsetWidth
    list.scrollTo({ left: step * 2, behavior: 'instant' as ScrollBehavior })
  })
  await expect(open).toHaveAttribute('data-chapter', 'growing-season', { timeout: 1_000 })
  await expect(page.locator('.cmp-pin.is-picked')).toHaveAttribute('data-chapter', 'growing-season', { timeout: 250 })
  // ... and lights its home region and draws the road to its stop
  await expect(page.locator('.cmp-map-svg [data-region="oakvale"]')).toHaveAttribute('data-lit', 'true')
  await expect(page.locator('.cmp-map-route')).toHaveAttribute('data-to', 'growing-season')
  // a sealed postcard's back carries the co-op's seal and Cath's teaser
  const back = open.locator('.cmp-sealed-back')
  await expect(back.locator('.cmp-sealed-wax')).toBeVisible()
  await expect(back.locator('.cmp-teaser')).toContainText('wellies')
  await expect(back.locator('.cmp-sealed-when')).toHaveText(/chapter 2/i)
  const wax = await back.locator('.cmp-sealed-wax').boundingBox()
  expect(wax!.width).toBeGreaterThanOrEqual(40)

  // the last card is narrower than a step, so the deck's end opens it (it stopped 8 px short and never did)
  await page.locator('.cmp-path').evaluate((list) => list.scrollTo({ left: list.scrollWidth, behavior: 'instant' as ScrollBehavior }))
  await expect(open).toHaveAttribute('data-chapter', 'kingsmarket', { timeout: 1_000 })

  // the arrow keys step the focus along the deck
  const cards = page.locator('.cmp-path > .cmp-stop > .cmp-card')
  await cards.nth(1).focus()
  await page.keyboard.press('ArrowRight')
  await expect(cards.nth(2)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(cards.nth(1)).toBeFocused()
})
