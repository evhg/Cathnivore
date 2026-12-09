import { test, expect, type Page } from '@playwright/test'
import { clickSettled } from './setupSeed'

// Plan item 945: on an upright phone Pell stands at the clipboard's right end and acts Hollowell's turn: his pose
// (`data-pell-pose`) changes on the playback's beats. Reduced motion only cross-fades his features.

async function playToEnemyTurn(page: Page) {
  await page.goto('/?seed=7')
  await page.getByText('Quick Game').click()
  await page.getByLabel('Hot-seat (two humans)').check()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.papers-placard-bust').waitFor()
  // Record every pose the table's Pell takes from here on.
  await page.evaluate(() => {
    const w = window as unknown as { pellPoses: string[] }
    w.pellPoses = []
    const tick = () => {
      const p = document.querySelector('.papers-placard-bust')?.getAttribute('data-pell-pose') ?? ''
      if (p && w.pellPoses.at(-1) !== p) w.pellPoses.push(p)
      requestAnimationFrame(tick)
    }
    tick()
  })
  const graft = () => clickSettled(page.getByRole('button', { name: /^Graft:/ }))
  for (let i = 0; i < 3; i++) await graft()
  await page.getByRole('button', { name: "I'm ready" }).click()
  for (let i = 0; i < 3; i++) await graft()
  await expect(page.locator('.enemy-turn-playback.boardroom')).toBeVisible()
  // from the turn's first beat on
  await page.evaluate(() => {
    const w = window as unknown as { pellPoses: string[] }
    w.pellPoses = w.pellPoses.slice(-1)
  })
}

test("Pell's pose at the phone table changes during Hollowell's turn", async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width >= 600 || vp.width > vp.height, 'an upright phone')
  await playToEnemyTurn(page)
  await expect(page.locator('.enemy-turn-playback')).toHaveCount(0, { timeout: 15_000 })
  const poses = await page.evaluate(() => (window as unknown as { pellPoses: string[] }).pellPoses)
  // Round 1's pressure always places a Hollowell piece (Expand or Scout), so he takes a beat's pose: two poses or more.
  expect(poses.length, JSON.stringify(poses)).toBeGreaterThanOrEqual(2)
  expect(poses.some((p) => ['smug', 'scheme', 'gloat', 'rattled'].includes(p)), JSON.stringify(poses)).toBe(true)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test("Pell's pose change only fades", async ({ page }) => {
    const vp = page.viewportSize()!
    test.skip(vp.width >= 600 || vp.width > vp.height, 'an upright phone')
    await page.goto('/?seed=7')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.papers-placard-bust').waitFor()
    // his features' cross-fade stays (pell-feat-in is opacity only); the head's turn between poses goes
    const anim = await page.locator('.papers-placard-bust .pell-feat').first().evaluate((el) => getComputedStyle(el).animationName)
    expect(anim).toBe('pell-feat-in')
    const head = await page.locator('.papers-placard-bust .pell-head').evaluate((el) => getComputedStyle(el).transitionDuration)
    expect(head).toBe('0s')
  })
})
