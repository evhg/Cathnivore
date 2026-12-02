import { expect, test } from './own-gpu'

// Plan item 727: no strand of her long hair goes through her coat. On the title (hood down, the hair over her
// shoulders and back) scene().hairInCoat() casts rays in to the coat's axis from outside it for every sheet and lock
// vertex above the belt (bar the collar opening, where the hair tucks in by design); across the title's loop, as the
// hair sways and her head turns, none sits more than 4 mm inside the coat. Before the fix up to 16 vertices sat
// 5-15 mm inside it at the shoulder slope, the critique's strands poking through the coat at her shoulders.
// Plan item 790: pushing the hair off the coat keeps its layers: the sheet's locks stay over the sheet under them
// (scene().hairLockLift(); with the old snap to one shell up to 1.5% of them lay within 1 mm of the sheet, 0.9-1.5% at t 8-13).

type H = { depth: number; count: number; verts: number; at: number[] | null }
type L = { verts: number; flat: number; median: number }
type S = { setTime(t: number): void; hairInCoat(): H; hairLockLift(): L }
type W = { cathodeFront?: { ready: boolean; scene(): S } }

test('her hair stays outside her coat through the title loop', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one viewport is enough: the check is in her own frame, not on screen')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot')
  await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await page.waitForTimeout(2000)
  for (const t of [0, 4, 9, 13, 18, 22, 27]) {
    await page.evaluate((t) => (window as unknown as W).cathodeFront!.scene().setTime(t), t)
    await page.waitForTimeout(600)
    const h = await page.evaluate(() => (window as unknown as W).cathodeFront!.scene().hairInCoat())
    // The check reached the hair: thousands of its vertices sit over the coat.
    expect(h.verts, `t ${t}`).toBeGreaterThan(1000)
    expect(h.count, `t ${t} ${JSON.stringify(h)}`).toBe(0)
    expect(h.depth, `t ${t} ${JSON.stringify(h)}`).toBeLessThanOrEqual(0.004)
    const l = await page.evaluate(() => (window as unknown as W).cathodeFront!.scene().hairLockLift())
    expect(l.verts, `t ${t}`).toBeGreaterThan(1000)
    expect(l.flat, `t ${t} ${JSON.stringify(l)}`).toBeLessThan(0.006)
    expect(l.median, `t ${t} ${JSON.stringify(l)}`).toBeGreaterThan(0.005)
  }
})
