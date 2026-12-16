import { test, expect, type Page } from '@playwright/test'
import { clickSettled } from './setupSeed'

// Plan item 1002: on an upright phone Hollowell's plan is Pell's chip, so each region his next Squeeze or Expand hits
// wears a stamp on the board, clear of every name plate, count and piece; the chip's three studs are the moves'
// pictures (16 px+); a tap on a stamp opens the plan at that move. A desktop keeps its memo and draws no stamps.
const isPhone = (name: string) => name === 'phone'

test('each region Hollowell targets is stamped, clear of names and pieces, and a stamp opens its move', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo.project.name), 'upright phone only')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.game')).toBeVisible()
  await expect(page.locator('.region-hex .threat-edge').first()).toBeAttached({ timeout: 10_000 })
  await page.waitForTimeout(800)
  const m = await page.evaluate(() => {
    const rect = (e: Element) => e.getBoundingClientRect()
    const targets = [...document.querySelectorAll('.region-hex .threat-edge')].map((e) => ({ region: e.closest('[data-region]')!.getAttribute('data-region')!, slot: e.getAttribute('data-threat')! }))
    const stamps = [...document.querySelectorAll('.plan-stamp')].map((s) => ({ region: s.getAttribute('data-region')!, slot: s.getAttribute('data-slot')!, seal: rect(s.querySelector('.plan-stamp-seal')!) }))
    const meets: string[] = []
    const avoid = [...document.querySelectorAll('.region-plaque, .region-status, .piece-slot, .stall-piece, .board-landmark')].filter((e) => rect(e).width > 0)
    for (const s of stamps) {
      const a = s.seal
      for (const e of avoid) {
        const b = rect(e)
        // 1 px of give: a seal's anti-aliased edge meeting a plate's isn't a clash
        if (a.left + 1 < b.right && b.left + 1 < a.right && a.top + 1 < b.bottom && b.top + 1 < a.bottom) meets.push(`${s.region} meets ${e.getAttribute('class')} of ${e.closest('[data-region], [data-sign]')?.getAttribute('data-region') ?? e.closest('[data-sign]')?.getAttribute('data-sign')}`)
      }
    }
    const studs = [...document.querySelectorAll('.papers-placard-slot svg.plan-art')].map((e) => rect(e).width)
    return { targets, stamps: stamps.map((s) => ({ region: s.region, slot: s.slot, w: s.seal.width })), meets, studs }
  })
  expect(m.targets.length).toBeGreaterThan(0)
  expect(m.stamps.map((s) => `${s.slot} ${s.region}`).sort()).toEqual(m.targets.map((t) => `${t.slot} ${t.region}`).sort())
  for (const s of m.stamps) expect(s.w, JSON.stringify(s)).toBeGreaterThanOrEqual(26)
  expect(m.meets).toEqual([])
  expect(m.studs).toHaveLength(3)
  for (const w of m.studs) expect(w).toBeGreaterThanOrEqual(16)

  const first = m.stamps[0]!
  await page.locator(`.plan-stamp[data-region="${first.region}"]`).click()
  await expect(page.locator('.plan-strip[data-open]')).toBeVisible()
  await expect(page.locator(`.plan-strip-item[data-slot="${first.slot}"] > button`)).toHaveAttribute('aria-pressed', 'true')
  // the region's own sheet (the close-up) didn't open under it
  await expect(page.locator('.region-closeup')).toHaveCount(0)
})

test('a desktop table draws no stamps', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.region-hex .threat-edge').first()).toBeAttached({ timeout: 10_000 })
  await expect(page.locator('.plan-stamp')).toHaveCount(0)
})

// Round 2: the Expand card has moved on to Squeeze, so its regions wear the clay stamp, and the next Expand's the orange.
async function playToRoundEnd(page: Page) {
  const playback = page.locator('.enemy-turn-playback')
  const ready = page.getByRole('button', { name: "I'm ready" })
  const choose = page.getByRole('button', { name: 'Choose Produce' })
  const graft = page.getByRole('button', { name: /^Graft:/ })
  for (let i = 0; i < 30; i++) {
    await playback.or(ready).or(choose).or(graft).first().waitFor()
    if (await playback.isVisible()) return
    if (await ready.isVisible()) await ready.click()
    else if (await choose.isVisible()) await choose.click()
    else {
      await clickSettled(graft)
      await page.waitForTimeout(250)
    }
  }
  throw new Error('no round end')
}

test('round 2 stamps the Squeeze in clay beside the Expand, none on a piece', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo.project.name), 'upright phone only')
  test.setTimeout(60_000)
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByLabel('Hot-seat (two humans)').check()
  await page.getByRole('button', { name: 'Start' }).click()
  await playToRoundEnd(page)
  await page.locator('.enemy-turn-playback').click()
  await expect(page.locator('.enemy-turn-playback')).toHaveCount(0, { timeout: 10_000 })
  const ready = page.getByRole('button', { name: "I'm ready" })
  if (await ready.isVisible()) await ready.click()
  await page.waitForTimeout(800)
  const targets = await page.locator('.region-hex .threat-edge').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-threat')} ${e.closest('[data-region]')!.getAttribute('data-region')}`).sort())
  const stamps = await page.locator('.plan-stamp').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-slot')} ${e.getAttribute('data-region')}`).sort())
  expect(targets.some((t) => t.startsWith('squeeze'))).toBe(true)
  expect(stamps).toEqual(targets)
  await page.screenshot({ path: testInfo.outputPath('round2.png') })
})
