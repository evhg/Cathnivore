import { expect, test } from '@playwright/test'

// Plan item 61: water you can watch. A tap that joins a tile to the river fills it within 600 ms (`data-wet`,
// set when the water really arrives), and a tap that cuts the river drains what lay past the cut.
test('a joining tap fills the tile within 600 ms', async ({ page }) => {
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve: () => void } }).runnelTest.nearlySolve())
  const last = page.locator('#board [data-last]')
  await expect(last).not.toHaveAttribute('data-wet', '1')
  await last.click()
  await expect(last).toHaveAttribute('data-wet', '1', { timeout: 600 })
})

test('a tap that cuts the river drains it', async ({ page }) => {
  // Release blocker 2026-11-07: a daily can start with only its spring wet (today's did), so the board is laid out
  // as `?shotsolve` sets it: every piece on its solution but one, a river running from the spring whatever the day.
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.waitForSelector('#board .tiles > g.cell')
  const wet = page.locator('#board .tiles > g.cell[data-wet]')
  await expect.poll(() => wet.count(), { timeout: 3_000 }).toBeGreaterThan(1)
  // Turn tiles on the river until one turn leaves fewer tiles watered; what lay past the cut drains.
  const candidates = await page.locator('#board .tiles > g.cell.wet:not(.spring):not(.fixed):not(.locked):not(.reservoir)').evaluateAll((gs) =>
    gs.map((g) => [...g.parentElement!.children].indexOf(g)),
  )
  let drained = false
  for (const i of candidates.slice(0, 6)) {
    const before = await wet.count()
    // (red E2E 2026-12-07: a watered field's crop sways past its tile's top, so the cell's box, which Playwright
    // checks for any part of a role=button cell, is never 'stable'; the hex itself stands still, so click its middle)
    await page.locator('#board .tiles > g.cell').nth(i).locator('polygon.tile').click({ force: true })
    await page.waitForTimeout(450)
    if ((await wet.count()) < before) {
      drained = true
      break
    }
  }
  expect(drained).toBe(true)
})

// Plan item 421: dry channels carry no `data-wet`, joined ones do, and under reduced motion a joining tap fills the
// tile at once: no delay, and no transition on the water.
test('under reduced motion a joining tap fills the channel at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve: () => void } }).runnelTest.nearlySolve())
  const last = page.locator('#board [data-last]')
  await expect(last).not.toHaveAttribute('data-wet', '1')
  await last.click()
  await expect(last).toHaveAttribute('data-wet', '1', { timeout: 150 })
  const t = await last.locator('.water').first().evaluate((w) => getComputedStyle(w).transitionDuration)
  // (the site's reduced-motion rule sets every transition to 1 ms)
  expect(t.split(',').every((d) => parseFloat(d) <= 0.01), t).toBe(true)
})
