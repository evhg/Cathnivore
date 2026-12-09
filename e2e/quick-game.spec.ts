import { test, expect } from '@playwright/test'

// SPEC 11.4 gate 5: "a full Solo Quick Game reaches the end screen, with the test driving the human
// producer through the UI using HeuristicBot choices and the AI teammate playing itself." `?e2eAutoplay=1`
// (src/ui/Game.tsx) makes every producer act via HeuristicBot instead of waiting for clicks, and skips the
// enemy-turn caption playback instantly, so the whole game (at most 10 rounds, SPEC 4.8) finishes in a
// handful of seconds instead of requiring the test to know which button to click each turn.
test('a full Solo Quick Game reaches the end screen', async ({ page }) => {
  // A whole autoplayed game takes 10-15 s on a busy machine: the 30 s default leaves no margin.
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(String(err)))

  await page.goto('/?e2eAutoplay=1')
  await page.getByText('Quick Game').click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
  await page.getByRole('button', { name: 'Start' }).click()

  await expect(page.locator('.end-screen')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Back to Title' })).toBeVisible()
  // Plan item 8: Play again is the primary action, with the round-by-round chart and a grade.
  await expect(page.locator('.end-actions .primary')).toContainText('Play again')
  await expect(page.locator('.end-tally [data-tally-row]').first()).toBeVisible()
  if (test.info().project.name === 'desktop-chromium') {
    // At D the tally slate sits above the fold, in the rail.
    const chart = (await page.locator('.end-tally').boundingBox())!
    expect(chart.y + chart.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  }
  await expect(page.locator('.end-grade')).toHaveAttribute('data-grade', /^[SABCD]$/)

  // SPEC 4.8: "the end screen shows the reason, a short story line, and stats: regions liberated, rounds
  // played, cards bought and schemes played."
  await expect(page.locator('.end-screen-story')).not.toBeEmpty()
  await expect(page.locator('.end-screen-stats')).toContainText(/bought/)
  await expect(page.locator('.end-screen-stats')).toContainText(/freed/)

  expect(errors).toEqual([])
})

// Plan item 8: "Play again" replays the same seed, so an autoplayed game ends exactly the same way.
test('Play again starts the same seed', async ({ page }) => {
  // Two whole autoplayed games: the 30 s default ran out at the last step in the 2026-11-07 release run; one game
  // took over 30 s on a loaded CI runner (E2E 7a8ab031), as the tutorial's did.
  test.setTimeout(150_000)
  await page.goto('/?e2eAutoplay=1')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  const end = page.locator('.end-screen')
  await expect(end).toBeVisible({ timeout: 60_000 })
  const seed = await end.getAttribute('data-seed')
  const stats = await page.locator('.end-screen-stats').textContent()
  await page.getByRole('button', { name: /Play again/ }).click()
  await expect(end).toBeVisible({ timeout: 60_000 })
  expect(await end.getAttribute('data-seed')).toBe(seed)
  await expect(page.locator('.end-screen-stats')).toHaveText(stats!)
  // New game goes back to Setup.
  await page.getByRole('button', { name: 'New game' }).click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
})
