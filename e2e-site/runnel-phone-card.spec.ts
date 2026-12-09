import { expect, test, type Page } from '@playwright/test'

// Plan item 941: on an upright phone today's almanac is a paper card under the board, not a 104 px strip: the date in
// the display face, Bea's postcard at full width, her line, the whole month (today outlined, solved days filled), the
// week's beds and the streak. It is scrolled to, never over the board (the board's top doesn't move), and a solved day
// leads with the result. Its text passes AA on its paper.
const TODAY = '2026-12-09'
const day = (i: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)

async function open(page: Page, solvedToday: boolean, card = true) {
  const results: Record<string, unknown> = {}
  for (const i of [1, 2, 3, 5]) results[day(i)] = { number: 70 - i, timeMs: 90_000, taps: 30, par: 32 }
  if (solvedToday) results[TODAY] = { number: 74, timeMs: 134_000, taps: 31, par: 32 }
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00Z`))
  await page.addInitScript((r) => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: r, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true })), results)
  if (!card) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.getElementById('phone-card')?.remove()))
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('#board .tiles polygon.tile').first()).toBeVisible()
  await page.waitForTimeout(600)
}

const boardTop = (page: Page) => page.evaluate(() => Math.round(Math.min(...[...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect().top))))

test('the phone almanac is a card under the board with the whole month', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width > 600 || vp.height < vp.width, 'an upright phone')
  await open(page, false, false)
  const topWithout = await boardTop(page)
  await page.close()
  const p2 = await page.context().newPage()
  await open(p2, false)
  expect(await boardTop(p2)).toBe(topWithout)
  const card = p2.locator('#phone-card')
  await expect(card).toBeVisible()
  const box = (await card.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(340)
  // under the board's column, never over it: it starts at or below the first screen's foot
  const footBottom = await p2.evaluate(() => document.querySelector('.app')!.getBoundingClientRect().bottom)
  expect(box.y).toBeGreaterThanOrEqual(footBottom - 1)
  // the date in the display face, 22 px or more; the rest 14 px or more
  const sizes = await card.evaluate((c) => ({
    date: parseFloat(getComputedStyle(c.querySelector('#pc-date')!).fontSize),
    small: Math.min(...[...c.querySelectorAll<HTMLElement>('.pc-note, .pc-sky figcaption, .pc-title, .pc-cal > i, .pc-cal > b, .pc-beds b, .pc-figs span:last-child')].map((e) => parseFloat(getComputedStyle(e).fontSize))),
  }))
  expect(sizes.date).toBeGreaterThanOrEqual(22)
  expect(sizes.small).toBeGreaterThanOrEqual(14)
  await expect(p2.locator('#pc-date')).toHaveText('Wednesday 9 December')
  // December: 31 cells, today outlined, this month's solved days (the 4th, 6th, 7th and 8th) filled
  await expect(p2.locator('#pc-cal > i')).toHaveCount(31)
  await expect(p2.locator('#pc-cal > i.today')).toHaveText('9')
  await expect(p2.locator('#pc-cal > i.today.on')).toHaveCount(0)
  expect(await p2.locator('#pc-cal > i.on').allTextContents()).toEqual(['4', '6', '7', '8'])
  await expect(p2.getByRole('img', { name: 'December: 4 of 31 days watered' })).toBeAttached()
  await expect(p2.locator('#pc-beds .mw')).toHaveCount(7)
  await expect(p2.locator('#pc-sky-art svg')).toBeVisible()
  expect((await p2.locator('#pc-sky-art').boundingBox())!.height).toBeGreaterThanOrEqual(110)
  await expect(p2.locator('#pc-result')).toBeHidden()
  // AA on the card's paper
  const worst = await card.evaluate((c) => {
    // (a color-mix fill computes to color(srgb 0-1 ...), the rest to rgb(0-255 ...))
    const parse = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number).map((v) => (s.startsWith('color(') ? v * 255 : v))
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
    }
    let min = 99
    for (const el of c.querySelectorAll<HTMLElement>('.pc-kicker, #pc-date, figcaption, .pc-note, .pc-title, .pc-cal > b, .pc-cal > i, .pc-beds b, .pc-figs b, .pc-figs span:last-child')) {
      let bgEl: HTMLElement | null = el
      let bg = 'rgba(0, 0, 0, 0)'
      while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement }
      const lf = lum(parse(getComputedStyle(el).color))
      const lb = lum(parse(bg))
      min = Math.min(min, (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05))
    }
    return min
  })
  expect(worst).toBeGreaterThanOrEqual(4.5)
})

test('a solved day turns the phone card to the result', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width > 600 || vp.height < vp.width, 'an upright phone')
  await open(page, true)
  await expect(page.locator('#phone-card')).toHaveAttribute('data-solved', '')
  const result = page.locator('#pc-result')
  await expect(result).toBeVisible()
  await expect(result).toContainText('2:14')
  await expect(result).toContainText('31')
  await expect(result).toContainText('Under par')
  await expect(page.locator('#pc-cal > i.today.on')).toHaveText('9')
  // the card's foot scrolls clear of the result strip fixed over the screen's foot
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight))
  const strip = page.locator('#win-strip')
  if (await strip.isVisible()) {
    const s = (await strip.boundingBox())!
    const c = (await page.locator('#pc-figs').boundingBox())!
    expect(c.y + c.height).toBeLessThanOrEqual(s.y)
  }
})

test('the card stays off the desktop, where the rail is the almanac', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width <= 600, 'desktop')
  await open(page, false)
  await expect(page.locator('#phone-card')).toBeHidden()
})

test("the foot's almanac strip opens the card, and a new player's card has no zeros", async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width > 600 || vp.height < vp.width, 'an upright phone')
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00Z`))
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true })))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('#pc-figs .num')).toHaveCount(0)
  await expect(page.locator('#pc-figs .al-first-line')).toBeAttached()
  const more = page.getByRole('button', { name: "Open Bea's almanac page" })
  await expect(more).toBeVisible()
  const b = (await more.boundingBox())!
  expect(b.width).toBeGreaterThanOrEqual(30)
  expect(b.x + b.width, "inside the page gutter").toBeLessThanOrEqual(vp.width - 12)
  await more.click()
  // (scrolled as far as the page goes: the card, shorter than the screen, stands whole in view)
  await expect.poll(() => page.evaluate(() => { const r = document.getElementById('phone-card')!.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 && scrollY > 0 })).toBe(true)
})
