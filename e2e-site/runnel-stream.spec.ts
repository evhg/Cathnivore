import { test, expect, type Page } from '@playwright/test'

// Plan item 883: the water runs like a stream, not a metro map. Every channel through a tile (two openings, not a
// field's plot) carries its water round a curve: a bend turns in one fillet, a straight run meanders; the solve's water
// front still moves (two frames 600 ms apart differ); under reduced motion nothing on the water moves by transform.
const solve = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, climbDone: true, seenHelp: true, results: {} })))
  await page.goto('/runnel/?shotsolve&nohelp')
  await page.locator('[data-last]').waitFor()
  await page.locator('[data-last]').click({ force: true })
}

test('every channel through a tile curves', async ({ page }) => {
  await solve(page)
  await page.waitForTimeout(2500)
  const r = await page.evaluate(() => {
    const out = { through: 0, curved: 0, straight: [] as string[] }
    for (const cell of document.querySelectorAll<SVGGElement>('#board .tiles > g.cell[data-ends="2"]:not(.field), #board .tiles > g.cell.field.reservoir[data-ends="2"]')) {
      out.through++
      const w = cell.querySelector<SVGPathElement>('path.water.bend:not(.water-deep)')
      if (!w) {
        out.straight.push(cell.getAttribute('aria-label') ?? '?')
        continue
      }
      const L = w.getTotalLength()
      const [a, m, b] = [0, 0.5, 1].map((f) => w.getPointAtLength(L * f))
      const off = Math.abs((b!.x - a!.x) * (a!.y - m!.y) - (a!.x - m!.x) * (b!.y - a!.y)) / Math.hypot(b!.x - a!.x, b!.y - a!.y)
      if (off >= 2) out.curved++
      else out.straight.push(cell.getAttribute('aria-label') ?? '?')
    }
    return out
  })
  expect(r.through, 'channels through a tile on the daily').toBeGreaterThan(5)
  expect(r.straight, 'channels whose water runs ruler-straight').toEqual([])
  expect(r.curved).toBe(r.through)
})

test('the solve\'s water front moves', async ({ page }) => {
  await solve(page)
  await page.waitForTimeout(120)
  const a = await page.locator('#board').screenshot()
  await page.waitForTimeout(600)
  const b = await page.locator('#board').screenshot()
  expect(a.equals(b), 'two frames of the solve 600 ms apart').toBe(false)
})

test('under reduced motion the water moves by no transform', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await solve(page)
  await page.waitForTimeout(1500)
  const moving = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((an) => {
        const t = (an.effect as KeyframeEffect | null)?.target as Element | null
        if (!t?.closest('#board .waters, #board .shimmers')) return false
        return (an.effect as KeyframeEffect).getKeyframes().some((k) => 'transform' in k || 'strokeDashoffset' in k)
      })
      .map((an) => (an as CSSAnimation).animationName ?? 'transition'),
  )
  expect(moving).toEqual([])
})
