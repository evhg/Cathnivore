import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 895: on an upright phone a hand card held still rises out of the hand to read: 160 px wide or more, whole
// on the screen, in 120-250 ms; its Play key plays that card; a plain tap still plays at once, and a press elsewhere
// puts it back.
test('a held phone hand card is lifted to read, and its Play key plays it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone hand')
  test.setTimeout(90_000)
  for (const [width, height] of [[390, 844], [360, 780]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    const card = page.locator('.action-tray .actions > .action-item[data-hand-card]:not([data-cut-right])').filter({ hasText: 'Open Stall' }).first()
    await expect(card).toBeVisible()
    await page.waitForTimeout(800)
    const b = (await card.boundingBox())!
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.75)
    await page.mouse.down()
    const lift = page.getByTestId('hand-lift')
    await expect(lift).toHaveAttribute('data-ready', '', { timeout: 3000 })
    await page.mouse.up()
    const m = await lift.evaluate(async (e) => {
      const anim = e.getAnimations()[0]
      const t = anim?.effect?.getTiming()
      // measured once the rise is done (read mid-rise it was 123 px wide at 360, about 1 run in 5)
      await Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)))
      const r = e.querySelector('.hand-lift-card')!.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, ms: Number(t?.duration ?? 0) }
    })
    expect(m.w, `${width}: lifted width`).toBeGreaterThanOrEqual(160)
    expect(m.left).toBeGreaterThanOrEqual(0)
    expect(m.right).toBeLessThanOrEqual(width)
    expect(m.top).toBeGreaterThanOrEqual(0)
    expect(m.ms, `${width}: the rise`).toBeGreaterThanOrEqual(120)
    expect(m.ms).toBeLessThanOrEqual(250)
    // the release didn't play the card, nor close the lift
    await expect(lift).toBeVisible()
    await expect(page.getByText('Tap a glowing region, or drag the card onto one.')).toHaveCount(0)
    // a press on the board puts it back
    await page.mouse.click(width / 2, 120)
    await expect(lift).toHaveCount(0)
    // held again, its Play key plays the card (Open Stall asks for a region)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.75)
    await page.mouse.down()
    await expect(lift).toHaveAttribute('data-ready', '', { timeout: 3000 })
    await page.mouse.up()
    await lift.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(lift).toHaveCount(0)
    await expect(page.getByText('Tap a glowing region, or drag the card onto one.')).toBeVisible()
  }
})
