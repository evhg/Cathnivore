import { expect, test, type Page } from '@playwright/test'

// Plan item 938: a first visit (no game finished) points into Chapter 1. Campaign is the one hero, 1.25x Quick
// Game's area or more, stamped 'Start here: Chapter 1, the tutorial' (13 px or more); Cath's bubble grows a tail that
// ends within 40 px of it; Quick Game says 'after the tutorial', the Daily 'after Chapter 1' (item 959). A played save gets the normal menu.
const PLAYED = JSON.stringify({ version: 1, completed: [], playedAny: true })

async function menu(page: Page) {
  await page.locator('.title-menu').waitFor()
  await page.waitForTimeout(2800) // the title's rise, which the tail follows
  return page.evaluate(() => {
    const box = (el: Element | null | undefined) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    }
    const btn = (name: string) => [...document.querySelectorAll('.title-menu > button')].find((b) => b.textContent!.trim().startsWith(name))
    const stamp = document.querySelector('.title-cta-stamp')
    const svg = document.querySelector('.title-pointer')
    const end = svg?.getAttribute('data-end')?.split(',').map(Number)
    const o = svg?.getBoundingClientRect()
    return {
      campaign: box(btn('Campaign')),
      quick: box(btn('Quick Game')),
      stamp: stamp?.textContent ?? null,
      stampPx: stamp ? parseFloat(getComputedStyle(stamp).fontSize) : 0,
      after: [...document.querySelectorAll('.title-menu .title-cta-after')].map((n) => [n.closest('button')!.textContent!.trim().split(/\s/)[0], n.textContent, parseFloat(getComputedStyle(n).fontSize)]),
      end: end && o ? { x: o.x + end[0]!, y: o.y + end[1]! } : null,
      line: document.querySelector('.title-cath-line')?.textContent ?? '',
    }
  })
}

test('a fresh save points into Chapter 1; a played one gets the normal menu', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop-chromium'].includes(testInfo.project.name), 'P and D')
  await page.goto('/')
  const m = await menu(page)
  expect(m.stamp).toBe('Start here: Chapter 1, the tutorial')
  expect(m.stampPx).toBeGreaterThanOrEqual(13)
  expect((m.campaign!.w * m.campaign!.h) / (m.quick!.w * m.quick!.h)).toBeGreaterThanOrEqual(1.25)
  expect(m.after).toEqual([
    ['Quick', 'after the tutorial', 13],
    ['Daily', 'after Chapter 1', 13],
  ])
  expect(m.line).toContain('Chapter 1')
  // the tail's tip: its distance to the Campaign sign's box is 40 px or less
  const c = m.campaign!
  const dx = Math.max(c.x - m.end!.x, 0, m.end!.x - (c.x + c.w))
  const dy = Math.max(c.y - m.end!.y, 0, m.end!.y - (c.y + c.h))
  expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(40)
  // the hero is the tutorial's way in
  await page.locator('.title-menu > button.primary').click()
  await expect(page.getByRole('heading', { name: 'Campaign' })).toBeVisible()

  await page.evaluate((p) => localStorage.setItem('cathnivore:campaign:v1', p), PLAYED)
  await page.goto('/')
  const n = await menu(page)
  expect(n.stamp).toBeNull()
  expect(n.after).toEqual([])
  expect(n.end).toBeNull()
  expect(n.line).not.toContain('Chapter 1 shows you')
  expect(n.campaign!.w * n.campaign!.h).toBeLessThan(1.25 * n.quick!.w * n.quick!.h)
})

test('a finished game ends the first visit', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'once')
  test.setTimeout(120_000)
  await page.goto('/?e2eAutoplay=1')
  await expect(page.locator('.title-menu[data-first]')).toHaveCount(1)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.end-screen')).toBeVisible({ timeout: 60_000 })
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('cathnivore:campaign:v1') ?? '{}').playedAny === true, null, { timeout: 90_000 })
  await page.goto('/')
  await page.locator('.title-menu').waitFor()
  await expect(page.locator('.title-menu[data-first]')).toHaveCount(0)
})
