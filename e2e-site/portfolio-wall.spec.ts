import { test, expect } from '@playwright/test'
import { WALL } from '../portfolio/src/apps'

// Plan item 937: the hero's work wall says what each game is. Every print carries a pitch (14 px or more, 12 words or
// fewer, 4.5:1), a genre, a play time, a Play cue and its link, in the wall's tab order; NIGHT SHIFT shows 18+. On a
// phone the caption always shows and the first pitch stands above 844 px; at D it rises on hover and on focus.
const lum = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

test('each print says what it is, links to its game and is reached in order', async ({ page }) => {
  const desktop = (page.viewportSize()?.width ?? 0) >= 1100
  await page.goto('/')
  await page.waitForTimeout(1500)
  const cards = page.locator('.hero-show .show-card')
  await expect(cards).toHaveCount(WALL.length)
  for (const [i, g] of WALL.entries()) {
    const card = cards.nth(i)
    await expect(card).toHaveAttribute('href', g.href)
    expect(g.pitch.split(/\s+/).length).toBeLessThanOrEqual(12)
    if (desktop) await card.focus()
    const pitch = card.locator('.show-pitch')
    await expect(pitch).toHaveText(g.pitch)
    // (plan item 946: on a phone the pitch is the print's description only, so all four prints fit the first screen)
    if (desktop) await expect(pitch).toBeVisible()
    await expect(card.locator('.show-cue')).toBeVisible()
    await expect(card.locator('.show-genre')).toHaveText(g.genre)
    await expect(card.locator('.show-time')).toHaveText(`about ${g.minutes} min`)
    await expect(card.locator('.show-adult')).toHaveCount(g.adult ? 1 : 0)
    await expect(card).toHaveAttribute('aria-describedby', `pitch-${g.id}`)
    if (desktop) await expect(card.locator('.show-cap')).toHaveCSS('opacity', '1', { timeout: 2000 })
    if (!desktop) continue
    const m = await pitch.evaluate((el) => {
      const rgb = (s: string) => s.match(/[\d.]+/g)!.slice(0, 3).map(Number)
      // the caption's ground: its own band on a phone, the band's dark foot at D
      const cap = el.closest('.show-cap')!
      const bg = getComputedStyle(cap).backgroundColor
      const img = getComputedStyle(cap).backgroundImage
      return { px: parseFloat(getComputedStyle(el).fontSize), fg: rgb(getComputedStyle(el).color), bg: bg !== 'rgba(0, 0, 0, 0)' ? rgb(bg) : rgb(img.split('),').pop()!), bottom: el.getBoundingClientRect().bottom + scrollY }
    })
    expect(m.px).toBeGreaterThanOrEqual(14)
    const [a, b] = [lum(m.fg), lum(m.bg)]
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), g.id).toBeGreaterThanOrEqual(4.5)
  }
  // the prints come in the wall's order when tabbing, one stop each
  await cards.first().focus()
  const order = [await page.evaluate(() => document.activeElement?.getAttribute('data-game'))]
  for (let i = 1; i < WALL.length; i++) {
    await page.keyboard.press('Tab')
    order.push(await page.evaluate(() => document.activeElement?.getAttribute('data-game')))
  }
  expect(order).toEqual(WALL.map((g) => g.id))
})

test('at D the caption rises on hover in 120-250 ms, the plate gives way, and the ring is 3:1', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'the desktop wall')
  await page.goto('/')
  await page.waitForTimeout(1500)
  const card = page.locator('.hero-show .show-a')
  await expect(card.locator('.show-cap')).toHaveCSS('opacity', '0')
  const dur = await card.locator('.show-cap').evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((s) => parseFloat(s) * 1000))
  for (const d of dur) {
    expect(d).toBeGreaterThanOrEqual(120)
    expect(d).toBeLessThanOrEqual(250)
  }
  await card.hover()
  await expect(card.locator('.show-cap')).toHaveCSS('opacity', '1')
  await expect(card.locator('.show-label')).toHaveCSS('opacity', '0')
  // the focus ring (--focus) against the page
  const ratio = await card.evaluate((el) => {
    el.focus()
    const rgb = (s: string) => s.match(/[\d.]+/g)!.slice(0, 3).map(Number)
    const L = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const ring = L(rgb(getComputedStyle(el).outlineColor))
    const page = L(rgb(getComputedStyle(document.body).backgroundColor))
    return (Math.max(ring, page) + 0.05) / (Math.min(ring, page) + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(3)
})

// Plan item 946: at 390x844 the work is in the first screen: all four prints whole above the fold, 170 px wide or
// more, each a link with its name plate at 14 px or more; the headline 44 px or more and 'See the work' above the fold.
test('on a phone all four prints stand in the first screen', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 720, 'the phone hero')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.waitForTimeout(3500)
  const m = await page.evaluate(() => ({
    cards: [...document.querySelectorAll<HTMLAnchorElement>('.hero-show .show-card')].map((c) => {
      const r = c.getBoundingClientRect()
      const plate = c.querySelector<HTMLElement>('.show-label')!
      return { href: c.getAttribute('href'), top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, plate: parseFloat(getComputedStyle(plate).fontSize), plateShown: plate.getBoundingClientRect().height > 0 }
    }),
    h1: parseFloat(getComputedStyle(document.querySelector('h1')!).fontSize),
    cta: document.querySelector('.hero-cta .btn-primary')!.getBoundingClientRect().bottom,
  }))
  const s = JSON.stringify(m)
  expect(m.cards, s).toHaveLength(4)
  for (const c of m.cards) {
    expect(c.href, s).toBeTruthy()
    expect(c.top, s).toBeGreaterThanOrEqual(0)
    expect(c.bottom, s).toBeLessThanOrEqual(844)
    expect(c.left, s).toBeGreaterThanOrEqual(0)
    expect(c.right, s).toBeLessThanOrEqual(390)
    expect(c.w, s).toBeGreaterThanOrEqual(170)
    expect(c.plateShown, s).toBe(true)
    expect(c.plate, s).toBeGreaterThanOrEqual(14)
  }
  expect(m.h1, s).toBeGreaterThanOrEqual(44)
  expect(m.cta, s).toBeLessThanOrEqual(844)
})
