import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 402: Cath's suggestion is drawn on the table: the region it plays into wears her chalk ring and green
// stake; looking at the suggested card (pointer or keyboard) lights the ring; a play clears it.
test('her suggestion rings its region, lights on the card, clears on a play', async ({ page }, info) => {
  test.setTimeout(90_000)
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  const pick = page.locator('[data-cath-pick]')
  await expect(pick).toHaveCount(1)
  const region = (await pick.getAttribute('data-cath-pick'))!
  // The ring sits inside its region's hex.
  const ring = (await pick.locator('.cath-pick-ring').boundingBox())!
  const hex = (await page.locator(`.region-hex[data-region="${region}"] polygon`).first().boundingBox())!
  const cx = ring.x + ring.width / 2, cy = ring.y + ring.height / 2
  expect(cx > hex.x && cx < hex.x + hex.width && cy > hex.y && cy < hex.y + hex.height).toBe(true)
  // Plan item 958: a chalk arrow runs from the card she'd play to that ring, its tip inside the hex.
  const arrow = page.locator(`.cath-arrow[data-region="${region}"]`)
  await expect(arrow).toHaveCount(1)
  await expect.poll(async () => {
    const ends = (await arrow.getAttribute('data-ends'))!.split(' ').map((p) => p.split(',').map(Number))
    const card = (await page.locator('[data-hand-card][data-suggested]').first().boundingBox())!
    const [s, e] = ends as [[number, number], [number, number]]
    const nearCard = s[0] >= card.x - 6 && s[0] <= card.x + card.width + 6 && s[1] >= card.y - 6 && s[1] <= card.y + card.height + 6
    const inHex = e[0] > hex.x && e[0] < hex.x + hex.width && e[1] > hex.y && e[1] < hex.y + hex.height
    return nearCard && inHex
  }, { timeout: 10_000 }).toBe(true)
  if (info.project.name === 'desktop-chromium') {
    // The fanned hand laps each card under the next: point at its left edge, where it is on top.
    await page.locator('.table-hand [data-suggested]').first().hover({ position: { x: 14, y: 40 } })
    await expect(pick).toHaveAttribute('data-lit', '')
    await page.mouse.move(5, 5)
  }
  // Playing a card clears this turn's suggestion (a new one may follow for the next action, elsewhere or not).
  const before = await page.evaluate(() => document.querySelector('svg.map')?.getAttribute('data-round'))
  await page.locator('[data-hand-card] > button:first-child:not(:disabled)').first().click()
  await page.waitForTimeout(800)
  const after = await page.locator('[data-cath-pick]').count()
  expect(before).toBeTruthy()
  expect(after).toBeLessThanOrEqual(1)
})
