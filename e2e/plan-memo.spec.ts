import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 951: at a 1440x900 desktop table Hollowell's plan is Pell's memo. Each target region is a chip of its own
// under its move: hovering or focusing it outlines that region alone on the board within 200 ms, and every row and
// chip is reachable by keyboard with a name. No memo text is under 13 px, the conveyor pips are 10 px, and the memo,
// the drawer tabs, Pell's portrait and the board's region labels don't meet.

async function start(page: Page, seed: string) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, seed)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.locator('.plan-strip').waitFor()
  await page.waitForTimeout(800)
}

const lit = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<SVGGElement>('.map-wrap g[data-region][data-threat]')].map((g) => g.dataset.region!))

test.beforeEach(({ isMobile }, testInfo) => {
  test.skip(isMobile || !testInfo.project.name.startsWith('desktop'), 'a desktop table only')
})

test('a target chip lights its own region on hover and focus', async ({ page }) => {
  await start(page, '7')
  const chips = page.locator('.plan-memo-chip')
  expect(await chips.count(), 'chips on the memo').toBeGreaterThan(0)
  for (let i = 0; i < (await chips.count()); i++) {
    const chip = chips.nth(i)
    const region = (await chip.getAttribute('data-memo-chip'))!
    await expect(chip).toHaveAttribute('aria-label', /targets .+: show it on the board/)
    await chip.hover()
    await page.waitForTimeout(200)
    expect(await lit(page), `hovering ${region}`).toEqual([region])
  }
  await page.mouse.move(700, 880)
  await page.waitForTimeout(200)
  expect(await lit(page)).toEqual([])
  // By keyboard: focus walks the rows and the chips; a focused chip lights its region.
  await chips.first().focus()
  await page.waitForTimeout(200)
  expect(await lit(page)).toEqual([await chips.first().getAttribute('data-memo-chip')])
  const named = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.plan-strip-item > button:first-child, .plan-memo-chip')].every(
      (b) => b.tabIndex >= 0 && ((b.getAttribute('aria-label') ?? b.textContent ?? '').trim().length > 3),
    ),
  )
  expect(named, 'every row and chip focusable and named').toBe(true)
})

test('the memo keeps clear of the tabs, Pell and the region labels, its text 13 px or more', async ({ page }) => {
  await start(page, '7')
  const m = await page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect()
    const meet = (a: DOMRect, b: DOMRect, gap = 0) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap
    const memo = box(document.querySelector('.plan-strip')!)
    const tabs = [...document.querySelectorAll('.drawer-key')].filter((e) => e.getClientRects().length).map(box)
    const pell = box(document.querySelector('.rival-frame')!)
    const labels = [...document.querySelectorAll('.map-wrap .region-name')]
      .filter((e) => e.getClientRects().length)
      .map(box)
    const small: string[] = []
    for (const e of document.querySelectorAll('.plan-strip *')) {
      const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join('')
      if (!t || !e.getClientRects().length || e.closest('.visually-hidden, [data-chips-out], .tooltip-trigger')) continue
      const cs = getComputedStyle(e)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      if (parseFloat(cs.fontSize) < 13) small.push(`${t} ${cs.fontSize}`)
    }
    const pips = [...document.querySelectorAll('.plan-strip-dial i')].filter((e) => e.getClientRects().length).map((e) => Math.min(box(e).width, box(e).height))
    return {
      tabs: tabs.length,
      tabHit: tabs.some((t) => meet(memo, t, 8)),
      pellHit: meet(memo, pell),
      labels: labels.length,
      labelHit: labels.filter((l) => meet(memo, l) || meet(pell, l)).length,
      small,
      pip: Math.min(...pips),
    }
  })
  expect(m.tabs).toBeGreaterThan(0)
  expect(m.labels).toBeGreaterThan(0)
  expect(m.tabHit, 'the memo 8 px clear of the drawer tabs').toBe(false)
  expect(m.pellHit, 'the memo off Pell').toBe(false)
  expect(m.labelHit, 'region labels under the memo or Pell').toBe(0)
  expect(m.small, 'memo text under 13 px').toEqual([])
  expect(m.pip, 'conveyor pips').toBeGreaterThanOrEqual(10)
})
