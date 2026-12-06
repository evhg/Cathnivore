import { expect, test } from '@playwright/test'

// Plan item 896: the valley garden keeps a plant per day solved this week. On a phone the board's last hexes leave the
// garden a narrow strip (74 px with six earlier dailies solved), and the older solved beds used to tuck away (3 of 7
// showed); they now stand in a back row of smaller beds behind the front row.
test('the garden shows a plant for every day solved this week', async ({ page }) => {
  const today = new Date().toISOString().slice(0, 10)
  const results: Record<string, unknown> = {}
  for (let i = 1; i <= 6; i++)
    results[new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)] = { number: 100 - i, timeMs: 60000, taps: 20, par: 22 }
  await page.addInitScript((r) => {
    localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: r, bestPractice: {}, practiceSolved: 3, seenHelp: true }))
  }, results)
  await page.goto('/runnel/?nohelp')
  await page.locator('#bea-crops > i').first().waitFor({ state: 'attached' })
  await page.waitForTimeout(1200)
  const m = await page.evaluate(() => {
    const g = document.querySelector('.bea-garden')!.getBoundingClientRect()
    const beds = [...document.querySelectorAll<HTMLElement>('#bea-crops > i')]
    const solved = beds.filter((b) => b.classList.contains('bed-solved'))
    const shown = solved.filter((b) => b.getBoundingClientRect().width >= 12)
    return { garden: g.width, solved: solved.length, shown: shown.length }
  })
  test.skip(m.garden === 0, 'no valley garden at this size')
  expect(m.shown).toBe(m.solved)
})
