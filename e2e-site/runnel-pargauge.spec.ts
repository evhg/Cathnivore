import { expect, test } from '@playwright/test'

// Plan item 864: par as a sluice. The HUD's channel drains a notch a tap, reads on par at par and dries to clay past
// it; Cath says her over-par line once; it is 24 px tall or more and names the taps for a screen reader.
test('the par sluice runs down, then over par', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/runnel/?nohelp')
  await page.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await page.goto('/runnel/?nohelp')
  const gauge = page.locator('#par-gauge')
  await expect(gauge).toBeVisible()
  const par = Number(await page.locator('#hud-par').textContent())
  expect(par).toBeGreaterThan(0)
  await expect(gauge).toHaveAttribute('data-par-state', 'under')
  await expect(gauge).toHaveAttribute('aria-label', `0 of ${par} taps`)
  // (at D the sluice you see rides the board's watering tag; the HUD's stays for screen readers)
  const seen = (await page.locator('#par-gauge-d').isVisible()) ? page.locator('.par-gauge-d') : gauge
  const box = (await seen.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(24)
  const water = async () => seen.locator('.pg-water').evaluate((e) => e.getBoundingClientRect().width)
  const full = await water()
  expect(full).toBeGreaterThan(40)
  // One tile, turned round and round: it never solves the board.
  const tile = page.locator('.tiles > g.cell:not(.spring):not(.stone):not(.fixed) polygon.tile').first()
  for (let i = 0; i < par; i++) await tile.click({ force: true })
  await expect(gauge).toHaveAttribute('data-par-state', 'at')
  await expect.poll(water).toBeLessThan(2)
  await tile.click({ force: true })
  await expect(gauge).toHaveAttribute('data-par-state', 'over')
  await expect(gauge).toHaveAttribute('aria-label', `${par + 1} of ${par} taps, 1 over par`)
  await expect(page.locator('#host-line')).toHaveText(/Over par/)
  // ... said once a board: another tap past par doesn't bring it back once she has moved on.
  await page.evaluate(() => { document.getElementById('host-line')!.textContent = '' })
  await tile.click({ force: true })
  await expect(gauge).toHaveAttribute('aria-label', `${par + 2} of ${par} taps, 2 over par`)
  await expect(page.locator('#host-line')).not.toHaveText(/Over par/)
})

// Solved under par, the sluice empties toward the garden and says what was spared (`?shotsolve` leaves one tap).
test('solved under par, the spare water pours away', async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.waitForSelector('[data-last]')
  const gauge = page.locator('#par-gauge')
  await expect(gauge).toHaveAttribute('data-par-state', 'under')
  await page.locator('[data-last]').click()
  await expect(gauge).toHaveAttribute('data-pouring', '')
  const seen = (await page.locator('#par-gauge-d').isVisible()) ? page.locator('.par-gauge-d') : gauge
  await expect(seen.locator('.pg-word')).toHaveText(/\d+ to spare/)
  await expect.poll(() => seen.locator('.pg-water').evaluate((e) => e.getBoundingClientRect().width), { timeout: 5000 }).toBeLessThan(2)
})
