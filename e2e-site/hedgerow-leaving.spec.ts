import { expect, test } from '@playwright/test'

// Plan item 450: during a round the depot's board counts its lane's vehicles still to leave, ticking down as each
// pulls out (it said what was next only between rounds).
type HG = { game(): { phase: string; spawnQueue: unknown[] } | null; sendWave(g: unknown): void }

test('the depot counts down the round as its vehicles leave', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one size is enough')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate(() => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < 5; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { '5': true }, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/?sandbox=1&level=5')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    hg.sendWave(hg.game())
  })
  const plate = page.locator('.gate-plate[data-leaving]:not([hidden])').first()
  await expect(plate).toBeVisible({ timeout: 30_000 })
  const left = async () => Number(await plate.getAttribute('data-left'))
  // Read the count and its words in one go: a vehicle can leave between two separate reads.
  // (plan item 989: the count line alone; the plate's van chip counts those on the road)
  const [first, words] = await plate.evaluate((el) => [Number(el.getAttribute('data-left')), el.querySelector('.gate-plate-count')?.textContent])
  expect(words).toBe(`${first} to go`)
  await expect.poll(left, { timeout: 60_000 }).toBeLessThan(first)
  // (plan item 989: with those stacked behind the gate, whose '×N' stands down while the plate shows)
  const { queued, waiting } = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG & { convoy(): { cols: Array<{ lane: number; waiting: number }> } | null } }).hedgerow
    return { queued: hg.game()!.spawnQueue.length, waiting: (hg.convoy()?.cols ?? []).reduce((a, c) => a + c.waiting, 0) }
  })
  const n = await left()
  expect(n).toBeGreaterThanOrEqual(queued - 1)
  expect(n).toBeLessThanOrEqual(queued + waiting + 1)
  // Plan item 989: those on the road counted by the depot too, a van and the count on a chip on its front, within
  // 60 px of the plate (the lane's badge, an unlabelled number over the field, stands down while it shows)
  const chip = await plate.evaluate((el) => {
    const o = el.querySelector<HTMLElement>('.gate-plate-out')
    if (!o || o.hidden) return null
    const a = el.getBoundingClientRect(), b = o.getBoundingClientRect()
    return { n: Number(o.textContent), road: Number(el.getAttribute('data-road')), van: !!o.querySelector('svg'), gap: Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2) }
  })
  expect(chip, 'the van chip shows once vehicles are out').not.toBeNull()
  expect(chip!.n).toBe(chip!.road)
  expect(chip!.n).toBeGreaterThan(0)
  expect(chip!.van).toBe(true)
  expect(chip!.gap).toBeLessThanOrEqual(60)
})

// Plan item 743: on the phone at level 27 the depot stands half off the frame's left edge; its 'N to go' plate stands
// whole, 12 px or more inside the canvas (at 4 px it read as cut by the edge).
test('the phone l27 depot plate stands 12 px inside the frame', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the phone frame')
  test.setTimeout(180_000)
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate(() => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < 27; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { '27': true }, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/?sandbox=1&level=27')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    hg.sendWave(hg.game())
  })
  const plate = page.locator('.gate-plate[data-leaving]:not([hidden])').first()
  await expect(plate).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(2000)
  const { p, c } = await plate.evaluate((el) => ({ p: el.getBoundingClientRect().toJSON(), c: document.querySelector('canvas')!.getBoundingClientRect().toJSON() }))
  expect(p.x - c.x, 'left').toBeGreaterThanOrEqual(11.5)
  expect(c.x + c.width - (p.x + p.width), 'right').toBeGreaterThanOrEqual(11.5)
})
