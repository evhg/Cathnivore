import { test, expect, type Page } from '@playwright/test'

// Plan item 753: choosing a chapter draws the road from Cath's stop to it (the reveal mask's dash offset runs 1 -> 0
// over 600 ms); reduced motion fades the road in instead.
const KEY = 'cathnivore:campaign:v1'

async function open(page: Page) {
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByText('Campaign', { exact: false }).first().click()
  await expect(page.locator('.cmp-map-cath')).toBeVisible()
}

async function choose(page: Page, phone: boolean, n: number) {
  // (plan item 967: on a phone a map stop picks the chapter, the deck's tab row having gone)
  if (phone) await page.locator('.cmp-pin').nth(n).locator('.cmp-pin-hit').click({ force: true })
  else await page.locator('.cmp-path > .cmp-stop').nth(n).locator('.cmp-card').hover()
}

const offset = (page: Page) => page.locator('.cmp-route-reveal').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset))

test('choosing a chapter draws the road from Cath to it', async ({ page }, info) => {
  const phone = info.project.name === 'phone'
  test.skip(!phone && info.project.name !== 'desktop-chromium', 'phone and desktop')
  await open(page)
  // at rest Cath stands at the next chapter's stop: no road to draw
  if (phone) await expect(page.locator('.cmp-map-route')).toHaveCount(0)
  await choose(page, phone, 4)
  const route = page.locator('.cmp-map-route')
  await expect(route).toHaveAttribute('data-to', /.+/)
  const a = await offset(page)
  await page.waitForTimeout(120)
  const b = await offset(page)
  expect(a).not.toBe(b)
  await expect.poll(() => offset(page)).toBeLessThan(0.001)
  // a different choice draws afresh
  await choose(page, phone, 3)
  await expect(route).toHaveAttribute('data-to', 'the-plan')
  expect(await offset(page)).toBeGreaterThan(0.05)
})

test('reduced motion fades the road in, no draw', async ({ page }, info) => {
  const phone = info.project.name === 'phone'
  test.skip(!phone && info.project.name !== 'desktop-chromium', 'phone and desktop')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await choose(page, phone, 4)
  await expect(page.locator('.cmp-map-route')).toHaveCount(1)
  expect(await offset(page)).toBe(0)
  expect(await page.locator('.cmp-route-ink').evaluate((e) => getComputedStyle(e).animationName)).toBe('cmp-route-fade')
})

// Plan item 843: a spur to a chapter's further home never runs through a region's name (chapter 1's spur to Highmoor
// crossed 'Brindle Hills'; chapter 1 is the only chapter with two homes). Legs along the lane pass under the names'
// halos by design (item 333), so they aren't checked here.
test('the road keeps off the region names', async ({ page }, info) => {
  const phone = info.project.name === 'phone'
  test.skip(!phone && info.project.name !== 'desktop-chromium', 'phone and desktop')
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: [], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByText('Campaign', { exact: false }).first().click()
  await expect(page.locator('.cmp-map-cath')).toBeVisible()
  for (const n of [0]) {
    await choose(page, phone, n)
    await expect(page.locator('.cmp-map-route')).toHaveCount(1)
    const hits = await page.evaluate(() => {
      const ink = document.querySelector<SVGPathElement>('.cmp-route-ink')!
      const m = ink.getScreenCTM()!
      const boxes = [...document.querySelectorAll('.cmp-map-name')].map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() }))
      const out: string[] = []
      const len = ink.getTotalLength()
      for (let s = 0; s <= len; s += 0.5) {
        const p = ink.getPointAtLength(s)
        const x = m.a * p.x + m.c * p.y + m.e
        const y = m.b * p.x + m.d * p.y + m.f
        for (const b of boxes) if (x > b.r.left + 2 && x < b.r.right - 2 && y > b.r.top + 3 && y < b.r.bottom - 3 && !out.includes(b.t!)) out.push(b.t!)
      }
      return out
    })
    expect(hits, `chapter ${n + 1}`).toEqual([])
  }
})
