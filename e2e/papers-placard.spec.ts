import { test, expect } from '@playwright/test'

// Plan item 212: on an upright phone Hollowell's three moves fold into one placard hung from Pell's portrait, so
// the board starts near the top; a tap opens the memos as a sheet, and tapping one marks its hexes and closes it.
test('the phone placard is 52 px or less, the board starts by y 110, and the sheet opens and marks', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width >= 600 || vp.width > vp.height, 'an upright phone')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  const placard = page.locator('[data-intent-placard]')
  await expect(placard).toBeVisible()
  await expect(page.locator('.plan-strip')).toBeHidden()
  const pb = (await placard.boundingBox())!
  expect(pb.height).toBeLessThanOrEqual(52)
  const board = (await page.locator('.map-wrap').boundingBox())!
  expect(board.y).toBeLessThanOrEqual(110)
  // Plan item 519: the placard hangs on the board frame's top edge, inside it, clear of every hex
  expect(pb.y).toBeGreaterThanOrEqual(board.y - 1)
  const hexTop = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.region-hex polygon')].map((p) => p.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top)))
  expect(pb.y + pb.height).toBeLessThanOrEqual(hexTop)
  await expect(placard).toHaveAccessibleName(/Squeeze .*Expand .*Scout/)

  // No word on the placard under 13 px.
  const small = await placard.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>('.papers-placard-head b, .papers-placard-chip, .papers-placard-none, .papers-placard-more, .papers-placard-name')]
      .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13)
      .map((e) => e.textContent),
  )
  expect(small).toEqual([])

  await placard.click()
  await expect(placard).toHaveAttribute('aria-expanded', 'true')
  const sheet = page.locator('.plan-strip[data-open]')
  await expect(sheet).toBeVisible()
  // In the sheet too: every word 13 px or more, the target lines whole.
  const report = await sheet.evaluate((el) => {
    const small: string[] = []
    const cut: string[] = []
    for (const e of el.querySelectorAll<HTMLElement>('.plan-strip-headline, .plan-strip-effect, .plan-strip-target, .plan-chip')) {
      if (e.getBoundingClientRect().width < 2) continue
      if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.textContent ?? '')
      if (e.scrollHeight > e.clientHeight + 1) cut.push(e.textContent ?? '')
    }
    return { small, cut, right: el.getBoundingClientRect().right }
  })
  expect(report.small).toEqual([])
  expect(report.cut).toEqual([])
  expect(report.right).toBeLessThanOrEqual(vp.width)

  await sheet.locator('button', { hasText: 'Expand' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.region-hex[data-threat="expand"]')).not.toHaveCount(0)
  await expect(placard.locator('[data-slot="expand"][data-hot]')).toHaveCount(1)

  // Escape and a tap elsewhere close it.
  await placard.click()
  await expect(page.locator('.plan-strip[data-open]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.plan-strip[data-open]')).toHaveCount(0)
  await placard.click()
  await page.locator('.controls').click({ position: { x: 5, y: 5 } })
  await expect(page.locator('.plan-strip[data-open]')).toHaveCount(0)
})

test('desktop keeps the strip and has no placard', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, 'desktop')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await expect(page.locator('[data-intent-placard]')).toBeHidden()
  await expect(page.locator('.plan-strip')).toBeVisible()
  await expect(page.locator('.plan-strip-item')).toHaveCount(3)
})

// Plan item 945: Pell at half length at the board's top right (88 px or more), the clipboard's tabs readable
// (13 px or more at 4.5:1 or better), and neither meets a region's name plate or status badge.
test('the phone clipboard carries Pell at half length, clear of every region label and badge', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width >= 600 || vp.width > vp.height, 'an upright phone')
  await page.goto('/?seed=7')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  const bust = page.locator('.papers-placard-bust')
  await expect(bust).toBeVisible()
  await expect(bust).toHaveAttribute('data-pell-pose', /\w/)
  const report = await page.evaluate(() => {
    const rect = (e: Element) => e.getBoundingClientRect()
    const svg = document.querySelector('.papers-placard-bust svg.exec-portrait')!
    // the drawn figure: hair top to the suit's hem, as the box shows it
    const body = rect(svg.querySelector('.pell-body')!)
    const hair = rect(svg.querySelector('.pell-hair')!)
    const box = rect(svg)
    const figure = Math.min(body.bottom, box.bottom) - Math.max(hair.top, box.top)
    const bust = rect(document.querySelector('.papers-placard-bust')!)
    const plate = rect(document.querySelector('.papers-placard-name')!)
    const tabs = [...document.querySelectorAll('.papers-placard-slot')].map(rect)
    const ours = [bust, plate, ...tabs]
    const meets: string[] = []
    for (const e of document.querySelectorAll('.region-plaque, .region-status')) {
      const r = rect(e)
      if (r.width < 1) continue
      for (const o of ours) {
        if (o.left < r.right && r.left < o.right && o.top < r.bottom && r.top < o.bottom) meets.push(`${e.closest('[data-sign]')?.getAttribute('data-sign')} ${e.getAttribute('class')}`)
      }
    }
    return { figure, bust: bust.height, meets, right: bust.right }
  })
  expect(report.figure).toBeGreaterThanOrEqual(88)
  expect(report.meets).toEqual([])
  expect(report.right).toBeLessThanOrEqual(vp.width)
})
