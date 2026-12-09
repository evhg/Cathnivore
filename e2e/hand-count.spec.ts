import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 895: on an upright phone the hand says how much of it is in view ('3–5 of 6 · 8 not yet') on a plate on
// its top edge, and its arrows reach every hand card in turn: each comes whole into the screen, none rests cut.
test('the phone hand counts its cards and its arrows reach every one', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone hand')
  test.setTimeout(90_000)
  for (const [width, height] of [[390, 844], [360, 780]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    const plate = page.getByTestId('hand-count')
    await expect(plate).toBeVisible()
    await page.waitForTimeout(800)
    const total = await page.locator('.action-tray .actions > .action-item[data-hand-card]').count()
    await expect(plate.locator('.hand-count-hand')).toHaveText(new RegExp(`of ${total}$`))
    // the plate stands clear of the screen's sides and its arrows are a thumb's width
    const pb = (await plate.boundingBox())!
    expect(pb.x, 'plate inside left').toBeGreaterThanOrEqual(0)
    expect(pb.x + pb.width, 'plate inside right').toBeLessThanOrEqual(width)
    const seen = new Set<number>()
    const look = async () => {
      const m = await page.evaluate(() => {
        const row = document.querySelector('.action-tray .actions')!.getBoundingClientRect()
        return [...document.querySelectorAll('.action-tray .actions > .action-item[data-hand-card]')].map((c, i) => {
          const r = c.getBoundingClientRect()
          return { i, whole: r.left >= row.left - 3 && r.right <= row.right + 3, cut: c.hasAttribute('data-cut-right') }
        })
      })
      for (const c of m) if (c.whole && !c.cut) seen.add(c.i)
    }
    // back to the hand's start, then forward a page at a time
    const back = plate.getByRole('button', { name: 'Earlier cards' })
    for (let k = 0; k < 8 && (await back.isEnabled()); k++) {
      await back.click()
      await page.waitForTimeout(500)
    }
    await look()
    const on = plate.getByRole('button', { name: 'More cards' })
    for (let k = 0; k < 10 && seen.size < total; k++) {
      if (!(await on.isEnabled())) break
      await on.click()
      await page.waitForTimeout(500)
      await look()
    }
    expect([...seen].sort((a, b) => a - b), `${width}: every hand card came whole into view`).toEqual([...Array(total).keys()])
    // at rest nothing is cut by the screen: a card past the edge turns face down (item 287), the plate counts it
    const cutFaceUp = await page.evaluate(() =>
      [...document.querySelectorAll('.action-tray .actions > .action-item')].filter((c) => {
        const r = c.getBoundingClientRect()
        return r.width > 0 && r.left < innerWidth && r.right > innerWidth + 3 && !c.hasAttribute('data-cut-right')
      }).length,
    )
    expect(cutFaceUp, `${width}: face-up cards cut by the right edge`).toBe(0)
  }
})
