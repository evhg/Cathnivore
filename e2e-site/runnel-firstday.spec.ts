import { expect, test, type Page } from '@playwright/test'

// Plan item 873: a new player's almanac shows no zeros: before the first solve Bea's sketch (at D) and Cath's line take
// the figures' place; the first solve stamps the figures in (400-1200 ms; a fade under reduced motion).
const fresh = (page: Page) =>
  page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true }))
    }
  })
const figs = (page: Page) => page.locator(page.viewportSize()!.width > 600 ? '#rail-figures' : '#pal-figs')

for (const reduce of [false, true]) {
  test(`a fresh almanac has no zeros, and the first solve stamps the figures in${reduce ? ' (reduced motion)' : ''}`, async ({ page }) => {
    if (reduce) await page.emulateMedia({ reducedMotion: 'reduce' })
    await fresh(page)
    await page.goto('/runnel/?nohelp&shotsolve')
    const f = figs(page)
    await expect(f.locator('.al-first')).toBeVisible()
    await expect(f.locator('.al-first-line')).toContainText("Bea starts counting")
    const zeros = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#rail-figures .num, #pal-figs .num')].filter((e) => e.getClientRects().length && e.textContent!.trim() === '0').length)
    expect(zeros).toBe(0)
    if (page.viewportSize()!.width > 600) await expect(page.locator('#rail-figures .sk-par')).toHaveText(/^par \d+$/)
    await page.locator('#board g.cell[data-last] polygon.tile').click({ force: true })
    await expect(f).toHaveClass(/al-stamped/)
    await expect(f.locator('[aria-label="Dailies solved: 1"]')).toBeAttached()
    // (read from the computed style: on a phone the strip waits under the result, and the stamp plays when it shows)
    const anim = await f.locator('.al-solved').evaluate((e) => { const cs = getComputedStyle(e); return { name: cs.animationName, ms: parseFloat(cs.animationDuration) * 1000 } })
    expect(anim.name).toBe(reduce ? 'al-fade' : 'al-stamp')
    expect(anim.ms).toBeGreaterThanOrEqual(400)
    expect(anim.ms).toBeLessThanOrEqual(1200)
  })
}

test('a returning player\'s almanac keeps its figures, with no stamp', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: { '2026-11-26': { number: 1, timeMs: 90000, taps: 80, par: 85 } }, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true })))
  await page.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'))
  await page.goto('/runnel/?nohelp')
  const f = figs(page)
  await expect(f.locator('.al-solved')).toBeVisible()
  await expect(f.locator('.al-first')).toHaveCount(0)
  await expect(f).not.toHaveClass(/al-stamped/)
})
