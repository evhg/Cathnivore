import { expect, test } from '@playwright/test'

// Plan item 956: Hollowell's surveyor in the daily valley: a stake for each day of this week not yet solved, the
// surveyor 70 px tall or more at D and 40 on a phone, clear of the tiles, the garden, Cath's dock, her line and the HUD;
// a solve pulls one stake.
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)

test('the surveyor and a stake per unsolved day stand clear in the daily valley', async ({ page }) => {
  const today = iso(Date.now())
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
  // the week's days before today, solved
  const results: Record<string, unknown> = {}
  for (let i = 0; i < dow; i++) results[iso(Date.parse(`${today}T00:00:00Z`) - (dow - i) * 864e5)] = { taps: 20, par: 20, ms: 60000 }
  await page.addInitScript((r) => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, results: r })), results)
  await page.goto('/runnel/?nohelp')
  await page.locator('[data-survey]').first().waitFor({ state: 'attached' })
  await page.waitForTimeout(1500)
  const m = await page.evaluate(() => {
    const meets = (a: DOMRect, q: DOMRect) => a.left < q.right && q.left < a.right && a.top < q.bottom && q.top < a.bottom
    const blocks = [...document.querySelectorAll('#board polygon.tile, .bea-garden, .hud, .host, #host-face, #host-line, .progress-tag')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
    const one = (what: string) => {
      const el = document.querySelector<HTMLElement>(`[data-survey="${what}"]`)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { shown: !el.hidden && r.height > 0, h: r.height, stakes: Number(el.dataset.stakes ?? 0), hits: blocks.filter((q) => meets(r, q)).length }
    }
    return { surveyor: one('surveyor'), stakes: one('stakes'), wide: innerWidth >= 1100 }
  })
  const solved = Object.keys(results).length
  if (solved >= 5) {
    expect(m.surveyor).toBeNull()
  } else {
    expect(m.surveyor?.shown).toBe(true)
    expect(m.surveyor!.h).toBeGreaterThanOrEqual(m.wide ? 70 : 40)
    expect(m.surveyor!.hits).toBe(0)
  }
  expect(m.stakes?.stakes).toBe(7 - solved)
  if (m.stakes?.shown) expect(m.stakes.hits).toBe(0)
})

test('a daily solve pulls one stake', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, results: {} })))
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-survey="stakes"]').waitFor({ state: 'attached' })
  await expect(page.locator('[data-survey="stakes"]')).toHaveAttribute('data-stakes', '7')
  await page.locator('[data-last]').click({ force: true })
  await expect(page.locator('[data-survey="stakes"]')).toHaveAttribute('data-stakes', '6')
  await expect(page.locator('[data-survey="stakes"] .stake-pulled')).toHaveCount(1)
})
