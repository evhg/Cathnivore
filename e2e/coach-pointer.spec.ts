import { expect, test } from '@playwright/test'
import { clickSettled, fillSeed } from './setupSeed'

// Plan item 958: Cath's advice drawn on the table. Round 1 of seed 13 she'd play Supply in Brindle Hills: a chalk arrow
// runs from that card to her ring on Brindle Hills' hex; her tip previews the play (a ghost piece on the region); one
// tap on another card clears the arrow and the ring.
test('round 1: her arrow runs from the card she names to the region she names, and a tap on another card clears both', async ({ page }, info) => {
  test.setTimeout(90_000)
  const phone = info.project.name === 'phone'
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '13')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  if (!phone) await page.mouse.move(2, 2)

  const arrow = page.locator('.cath-arrow')
  await expect(arrow).toHaveCount(1, { timeout: 10_000 })
  const region = (await page.locator('[data-cath-pick]').getAttribute('data-cath-pick'))!
  expect(region).toBe('brindleHills')
  await expect(arrow).toHaveAttribute('data-region', region)

  // The arrow's ends: the suggested card (Supply) and inside the region's hex, once the hand has dealt in.
  const card = page.locator('[data-hand-card][data-suggested]').first()
  await expect(card).toContainText('Supply')
  const hex = (await page.locator(`.region-hex[data-region="${region}"] polygon`).first().boundingBox())!
  await expect
    .poll(async () => {
      const [s, e] = (await arrow.getAttribute('data-ends'))!.split(' ').map((p) => p.split(',').map(Number)) as [[number, number], [number, number]]
      const c = (await card.boundingBox())!
      const fromCard = s[0] >= c.x - 6 && s[0] <= c.x + c.width + 6 && s[1] >= c.y - 6 && s[1] <= c.y + c.height + 6
      const inHex = e[0] > hex.x && e[0] < hex.x + hex.width && e[1] > hex.y && e[1] < hex.y + hex.height
      return fromCard && inHex
    }, { timeout: 10_000 })
    .toBe(true)

  // Her tip names the same card and region; looking at it previews the play.
  const tip = phone ? page.locator('.cath-dock-tip') : page.locator('.table-cath-suggest')
  if (phone) {
    // Under webdriver her line stays until tapped: fold it, then a tap on her brings back her tip.
    const btn = page.locator('.cath-dock-btn')
    await btn.click()
    await expect(page.locator('.cath-dock[data-folded]')).toHaveCount(1)
    await btn.click()
  }
  await expect(tip).toBeVisible()
  await expect(tip.locator('[data-pick-name]')).toHaveText('Supply in Brindle Hills')
  await expect(page.locator('.map .ghost-piece')).toHaveCount(0)
  if (phone) await tip.tap()
  else await tip.hover()
  await expect(tip).toHaveAttribute('data-previewing', '')
  await expect(page.locator('.map .ghost-piece').first()).toBeAttached()
  if (phone) await tip.tap()
  else await page.mouse.move(2, 2)
  await expect(page.locator('.map .ghost-piece')).toHaveCount(0)

  // One tap on another card (Open Stall asks for a region, so it arms) clears the arrow and the ring.
  const stall = page.locator('[data-hand-card]').filter({ hasText: 'Open Stall' }).first().locator('button').first()
  if (phone) await clickSettled(stall)
  else await stall.click({ position: { x: 14, y: 40 } })
  await expect(arrow).toHaveCount(0)
  await expect(page.locator('[data-cath-pick]')).toHaveCount(0)
})
