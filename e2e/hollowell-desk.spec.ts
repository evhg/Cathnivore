import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 780: Hollowell is one presence at a desktop table. At 1440x900 and 1920x1080 a glossy desk holds the
// Quarterly Plan's memos and, in a wing down the cloth's right edge, Graham Pell's 150 px portrait; at 1280x800 the
// plaque runs on to wrap his medallion. The desk keeps clear of the region plates, the round ledger and the hand; a
// producer's bubble beside the wing is 200 px and at most four lines; a liberation changes his expression.
type Box = { x: number; y: number; width: number; height: number }
const meets = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const inside = (a: Box, b: Box) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.width <= b.x + b.width + 1 && a.y + a.height <= b.y + b.height + 1

async function start(page: Page, url = '/') {
  await page.goto(url)
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.waitForTimeout(1200)
}

for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 800]] as const) {
  test(`Hollowell's desk at ${w}x${h}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop table')
    await page.setViewportSize({ width: w, height: h })
    await start(page)
    const desk = page.locator('.table-head[data-hollowell-stage="desk"]')
    await expect(desk).toHaveCount(1)
    const frame = (await page.locator('.rival-frame').boundingBox())!
    const ledger = (await page.locator('.market-board').boundingBox())!
    const plates = await Promise.all((await page.locator('.map-wrap .region-plaque').all()).map(async (p) => (await p.boundingBox())!))
    const cards = (await Promise.all((await page.locator('.action-item[data-hand-card]').all()).map((c) => c.boundingBox()))).filter((b): b is Box => !!b)
    if (w >= 1400) {
      await expect(desk).toHaveAttribute('data-desk-wing', '')
      expect(frame.width).toBeGreaterThanOrEqual(150)
      // the portrait inside the desk's wing; the wing and the memo band are one desk
      const wing = (await page.locator('[data-desk-wing] .rival').boundingBox())!
      const band = (await desk.boundingBox())!
      expect(inside(frame, wing)).toBe(true)
      expect(wing.y).toBeLessThanOrEqual(band.y + band.height + 1)
      for (const part of [wing, band]) {
        expect(meets(part, ledger), 'the round ledger').toBe(false)
        for (const p of plates) expect(meets(part, p), 'a region plate').toBe(false)
        for (const c of cards) expect(meets(part, c), 'a hand card').toBe(false)
      }
    } else {
      // the plaque's slab runs on past his medallion's right edge
      const slabRight = await page.locator('.plan-strip[data-corp]').evaluate((el) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el, '::before').right))
      expect(slabRight).toBeGreaterThanOrEqual(frame.x + frame.width - 1)
      for (const p of plates) expect(meets(frame, p), 'a region plate').toBe(false)
    }
  })
}

test('a producer beside the desk speaks in a 200 px bubble, and a liberation changes Pell', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop table')
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page, '/?e2eMoment=1')
  await page.waitForFunction(() => typeof (window as unknown as { cathnivoreMoment?: unknown }).cathnivoreMoment === 'function')
  await page.waitForTimeout(1300)
  const rival = page.locator('[data-rival]')
  const before = await rival.getAttribute('data-mood')
  await page.evaluate(() => (window as unknown as { cathnivoreMoment: (k: string, r: string) => void }).cathnivoreMoment('liberate', 'kingsmarket'))
  await expect(rival).toHaveAttribute('data-mood', 'rattled')
  expect(before).not.toBe('rattled')
  const line = page.locator('[data-producer-line][data-beat=liberated]')
  await expect(line).toBeVisible({ timeout: 5000 })
  await page.waitForTimeout(500)
  const box = (await line.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(199)
  // at most four lines of words under the speaker's name
  const lines = await line.evaluate((e) => {
    const who = e.querySelector('.producer-line-who')!.getBoundingClientRect().height
    const lh = parseFloat(getComputedStyle(e).lineHeight)
    const cs = getComputedStyle(e)
    return Math.round((e.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - who) / lh)
  })
  expect(lines).toBeLessThanOrEqual(4)
  const wing = (await page.locator('[data-desk-wing] .rival').boundingBox())!
  expect(meets(box, wing), 'Pell').toBe(false)
  for (const p of await page.locator('.map-wrap .region-plaque').all()) expect(meets(box, (await p.boundingBox())!), 'a region plate').toBe(false)
})
