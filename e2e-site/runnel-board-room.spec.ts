import { expect, test } from '@playwright/test'

// Plan item 835: on an upright phone the board has the screen. Four rows of chrome (header, modes, Cath's Week, the
// numbers) stacked over it put its top at 222 and left it 398 px tall; now the numbers hang on a plaque over the
// valley's top-right corner, Cath's Week rides the almanac strip and her line docks over the valley's foot.
test('at 390x844 the daily board runs from under the modes nearly to the almanac, every hex whole to the touch', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'the upright phone')
  await page.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
  await page.waitForTimeout(800)
  const m = await page.evaluate(() => {
    const r = document.getElementById('board')!.getBoundingClientRect()
    const hexes = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')].map((t) => {
      const b = t.getBoundingClientRect()
      const cell = t.closest('g.cell')!
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      // a pointy-top hex's inscribed circle is its flat-to-flat width
      return { d: Math.min(b.width, (b.height * Math.sqrt(3)) / 2), hits: !!hit && cell.contains(hit) }
    })
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    const chip = box('#pal-week .week-chip')
    return {
      top: r.top,
      height: r.height,
      minD: Math.min(...hexes.map((h) => h.d)),
      misses: hexes.filter((h) => !h.hits).length,
      chipInFoot: chip.height > 0 && chip.top >= box('.foot').top,
      plaqueOnBoard: box('.hud').top >= r.top - 1 && box('.hud').bottom <= r.bottom,
      scroll: ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight,
    }
  })
  expect(m.top).toBeLessThanOrEqual(130)
  expect(m.height).toBeGreaterThanOrEqual(580)
  expect(m.minD).toBeGreaterThanOrEqual(44)
  expect(m.misses).toBe(0)
  expect(m.chipInFoot).toBe(true)
  expect(m.plaqueOnBoard).toBe(true)
  expect(m.scroll).toBeLessThanOrEqual(0)
})

test("a tap puts Cath's docked line away until her next one", async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'the upright phone')
  await page.goto('/runnel/?nohelp')
  const line = page.locator('#host-line')
  await expect(line).not.toBeEmpty()
  const before = await line.textContent()
  await line.click()
  await expect(page.locator('.host')).toHaveAttribute('data-hushed', '')
  await expect(line).toHaveCSS('opacity', '0')
  // her next line (here Practice's greeting) brings the dock back
  await page.locator('#tab-practice').click()
  await expect(line).not.toHaveText(before!)
  await expect(page.locator('.host')).not.toHaveAttribute('data-hushed')
})

// Plan item 837 (plan1204b runnel-solved): the solve's streak row read as seven 10 px squares. Each jar is now 14 px
// across with its lid, and the row says the streak in words.
test('the solve strip draws the streak as jars 14 px across, with its count in words', async ({ page }) => {
  await page.goto('/runnel/')
  await page.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await page.goto('/runnel/?shotwin')
  const jars = page.locator('#strip-nums .sn-jars i')
  await expect(jars).toHaveCount(7, { timeout: 10_000 })
  await expect(page.locator('#win-strip')).toBeVisible({ timeout: 10_000 })
  // (plan item 1001: at D the strip lands folded, its jars in the opened card)
  if (await page.locator('#win-strip[data-onboard][data-peek]').count()) await page.locator('#strip-more').click()
  for (const box of await jars.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })))) {
    expect(box.w).toBeGreaterThanOrEqual(14)
    expect(box.h).toBeGreaterThanOrEqual(18)
  }
  await expect(page.locator('#strip-nums .sn-jars-n')).toHaveText(/^\d+ days?$/)
})
