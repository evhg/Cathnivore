import { expect, test } from '@playwright/test'

// Item 761: at rest, before a round, the HUD portrait and her field mood read the smirk (her default in VISION's bible),
// not the old "determined", which read as a scowl at 40-60 px; a boss on the field sets her jaw.
type Hg = { game(): { enemies: unknown[] } | null }

test("Cath's HUD face rests on the smirk", async ({ page }) => {
  test.setTimeout(90_000)
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, move: true }
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((t) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: { 1: 3, 2: 3 }, seenBefore: { 3: true }, tips: t })), tips)
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: Hg }).hedgerow?.game(), null, { timeout: 60_000 })
  const face = page.locator('#hero-face')
  await expect(face).toHaveAttribute('data-expression', 'smirk')
  await expect(face.locator('svg')).toHaveCount(1)
  // the 52 px chip draws the small-scale face
  await expect(face.locator('svg.cath-small')).toHaveCount(1)
})

test("a change of mood crossfades the HUD face and leaves one face", async ({ page }) => {
  test.setTimeout(90_000)
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, move: true }
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((t) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: { 1: 3, 2: 3 }, seenBefore: { 3: true }, tips: t })), tips)
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: Hg }).hedgerow?.game(), null, { timeout: 60_000 })
  // low goodwill mid-round: she worries, and the old face fades out over the new
  await page.evaluate(() => {
    const g = (window as unknown as { hedgerow: { game(): { goodwill: number; phase: string } } }).hedgerow.game()
    g.goodwill = 1
    g.phase = 'wave'
  })
  const seen = await page.evaluate(
    () =>
      new Promise<{ out: boolean; n: number }>((res) => {
        const f = document.getElementById('hero-face')!
        let out = false
        const t0 = performance.now()
        const tick = (): void => {
          if (f.querySelector('svg.face-out')) out = true
          if (performance.now() - t0 > 1500) res({ out, n: f.querySelectorAll('svg').length })
          else requestAnimationFrame(tick)
        }
        tick()
      }),
  )
  expect(seen.out).toBe(true)
  expect(seen.n).toBe(1)
})
