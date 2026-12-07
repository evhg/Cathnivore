import { expect, test } from './own-gpu'

// Plan item 765: on an upright phone the title keeps its story without a tap: the folded Ledger shows its headline
// and photo, at least two of the List's prints show Cath's teaser line in view, and her face sits in the top 45%.
// (Plan item 907: on a tall phone the title is a poster and the Ledger and the List wait in its drawer: one tap on
// the strip's pull shows them all, no tap on the Ledger or the List itself.)

type B = { left: number; top: number; right: number; bottom: number }
type W = { cathodeFront?: { ready: boolean; scene(): { faceBox(): B } | null } }

test('the phone title shows the Ledger headline and the List teasers with one tap on the drawer', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone title')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await page.waitForSelector('#ledger-tab .lt-front', { state: 'attached', timeout: 90_000 })
  await page.locator('#drawer-pull').click()
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const inView = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.height > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
    }
    const head = document.querySelector('#ledger-tab .lt-front')!
    const teasers = [...document.querySelectorAll('#the-list-wall .rumour')].filter((e) => inView(e) && (e.textContent ?? '').length > 10)
    return {
      head: inView(head) ? head.textContent : '',
      headSize: parseFloat(getComputedStyle(head).fontSize),
      photo: inView(document.querySelector('#ledger-tab .lt-photo svg, #ledger-tab .lt-photo img')!),
      teasers: teasers.length,
      teaserSize: Math.min(...teasers.map((e) => parseFloat(getComputedStyle(e).fontSize))),
      face: (window as unknown as W).cathodeFront!.scene()!.faceBox(),
      vh: innerHeight,
    }
  })
  const s = JSON.stringify(m)
  expect(m.head!.length, s).toBeGreaterThan(10)
  expect(m.headSize, s).toBeGreaterThanOrEqual(12)
  expect(m.photo, s).toBe(true)
  expect(m.teasers, s).toBeGreaterThanOrEqual(2)
  expect(m.teaserSize, s).toBeGreaterThanOrEqual(12)
  expect((m.face.top + m.face.bottom) / 2, s).toBeLessThanOrEqual(m.vh * 0.45)
})
