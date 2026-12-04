import { test, expect } from '@playwright/test'

// Plan item 839: the regions are alive on the table. Every region on the board has at least three ambient loops
// (`[data-ambient]`: walkers, the landmark's own motion, the ground's gulls and reeds, the tile's idle life), each
// landmark stands at least 30% of its hex wide, and under reduced motion none of the loops runs.
async function startGame(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.map-wrap svg.map .board-landmark').first().waitFor()
  await page.waitForTimeout(600)
}

const report = () =>
  Array.from(document.querySelectorAll<SVGGElement>('.map-wrap svg.map .region-hex')).map((hex) => {
    const running = Array.from(hex.querySelectorAll('[data-ambient]')).filter((e) =>
      e.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity),
    )
    const hw = hex.querySelector('polygon')!.getBoundingClientRect().width
    const lm = hex.querySelector('.board-landmark')
    return { id: hex.dataset.region, running: running.length, lm: lm ? lm.getBoundingClientRect().width / hw : 0 }
  })

test('every region has three ambient loops and a landmark 30% of its hex', async ({ page }) => {
  await startGame(page)
  const regions = await page.evaluate(report)
  expect(regions.length).toBeGreaterThan(4)
  for (const r of regions) {
    expect(r.running, `${r.id} ambient loops`).toBeGreaterThanOrEqual(3)
    expect(r.lm, `${r.id} landmark width / hex`).toBeGreaterThanOrEqual(0.3)
  }
})

test('no ambient loop runs under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(page)
  const regions = await page.evaluate(report)
  for (const r of regions) expect(r.running, `${r.id} ambient loops`).toBe(0)
})
