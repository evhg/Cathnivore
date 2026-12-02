import { expect, test } from '@playwright/test'

// Plan item 795: Hollowell's 2D depots on their own lot. At D the second gate's depot on level 34 stands beside its
// road (it stood across the lead-in) with a forecourt down to it; on a phone the board reads its count and
// 'TO GO' at 18 px, wholly on the canvas and clear of Cath's bubble. (Placement over every level: the unit test.)
type W = { hedgerow?: { game: () => unknown; sendWave: (g: unknown) => void } }
type Box = { x: number; y: number; w: number; h: number }
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

test('level 34: the depots stand beside the road with a forecourt; the phone board reads at 18 px', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    const stars = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true }
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 34: true }, tips }))
  })
  await page.goto('/hedgerow/?2d&sandbox=1&level=34')
  await page.waitForFunction(() => !!(window as unknown as W).hedgerow?.game(), null, { timeout: 30_000 })
  await expect(page.locator('.depot[data-depot="1"]')).toBeAttached()
  await page.waitForTimeout(600)
  if (!hasTouch) {
    // The second gate's depot: beside the road, and its forecourt reaches down to it.
    const yard = page.locator('.depot[data-depot="1"] .depot-yard')
    await expect(yard).toBeAttached()
    const m = await page.evaluate(() => {
      const d = document.querySelector('.depot[data-depot="1"] > svg:not(.depot-jetty)')!.getBoundingClientRect()
      const y = document.querySelector('.depot[data-depot="1"] .depot-yard')!.getBoundingClientRect()
      return { d: { x: d.left, y: d.top, w: d.width, h: d.height }, y: { x: y.left, y: y.top, w: y.width, h: y.height } }
    })
    // The yard hangs from the building's foot, under its door.
    expect(Math.abs(m.y.y - (m.d.y + m.d.h))).toBeLessThanOrEqual(4)
    expect(m.y.h).toBeGreaterThan(6)
    return
  }
  // Phone: between rounds the count, then in the round count and 'TO GO', each 18 px or more.
  const measure = () =>
    page.evaluate(() => {
      const stage = document.querySelector('#canvas')!.getBoundingClientRect()
      return [...document.querySelectorAll<HTMLElement>('.depot .depot-board')].map((b) => {
        const r = b.getBoundingClientRect()
        const bubble = [...document.querySelectorAll<HTMLElement>('#bubble:not([hidden]), .cath-say:not([hidden])')].map((e) => e.getBoundingClientRect()).filter((e) => e.width)
        const next = b.querySelector<HTMLElement>('.depot-next')!
        return {
          count: parseFloat(getComputedStyle(b.querySelector('b')!).fontSize),
          word: getComputedStyle(next).display === 'none' ? 0 : parseFloat(getComputedStyle(next).fontSize),
          text: b.textContent?.trim(),
          inside: r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom,
          board: { x: r.left, y: r.top, w: r.width, h: r.height },
          bubbles: bubble.map((e) => ({ x: e.left, y: e.top, w: e.width, h: e.height })),
        }
      })
    })
  for (const b of await measure()) {
    expect(b.count).toBeGreaterThanOrEqual(18)
    expect(b.inside).toBe(true)
  }
  await page.evaluate(() => { const hg = (window as unknown as W).hedgerow!; hg.sendWave(hg.game()) })
  await expect(page.locator('.depot-board[data-going]').first()).toBeAttached()
  await page.waitForTimeout(800)
  for (const b of await measure()) {
    expect(b.text?.toUpperCase()).toContain('TO GO')
    expect(b.count).toBeGreaterThanOrEqual(18)
    expect(b.word).toBeGreaterThanOrEqual(18)
    expect(b.inside).toBe(true)
    for (const e of b.bubbles) expect(meets(b.board, e), `board ${b.text} under Cath's bubble`).toBe(false)
  }
})
