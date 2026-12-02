import { expect, test } from './own-gpu'

// Plan item 790: with the Ghost's hood up nothing of her hair clips the hood. scene().hairOutsideHood() tests every
// hair vertex the hood-up kit draws (the tucked sheet and the locks up to their draw range) against the hood's
// ellipsoid and the cowl below it, in the head's own frame, bar the face opening. Across the pick's loop none sits
// more than 3 mm outside. Before the fix the wind's sway still ran on the tucked hair: at t 3 s 22 vertices stood up
// to 7 mm out through the cowl's side by its hem.

type H = { depth: number; count: number; verts: number; at: number[] | null }
type S = { setTime(t: number): void; hairOutsideHood(): H }
type W = { cathodeFront?: { ready: boolean; scene(): S } }

test('the hood holds all her hair in through the pick loop', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one viewport is enough: the check is in her own frame, not on screen')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=classpick&shot&class=ghost')
  await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await page.waitForTimeout(2000)
  for (const t of [0, 3, 6, 9, 12]) {
    await page.evaluate((t) => (window as unknown as W).cathodeFront!.scene().setTime(t), t)
    await page.waitForTimeout(600)
    const h = await page.evaluate(() => (window as unknown as W).cathodeFront!.scene().hairOutsideHood())
    // The check reached the hair: the sheet and the locks under the hood.
    expect(h.verts, `t ${t}`).toBeGreaterThan(2000)
    expect(h.count, `t ${t} ${JSON.stringify(h)}`).toBe(0)
    expect(h.depth, `t ${t} ${JSON.stringify(h)}`).toBeLessThanOrEqual(0.003)
  }
})
