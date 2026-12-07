import { expect, test, type Page } from '@playwright/test'

// Plan item 906: Cath walks the valley. A small full-length Cath starts at the spring house, steps on along her route
// as a quarter, half and three quarters of the fields are watered, and walks to Bea's garden on the solve: 64 CSS px
// tall or more on a phone, never standing on a tile, moved by a transform alone.

const walker = (page: Page) =>
  page.evaluate(() => {
    const el = document.getElementById('valley-walker')!
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    // tiles under her figure's core (the box's middle 70%)
    let onTile = 0
    for (let y = r.top + 4; y < r.bottom - 4; y += 5)
      for (let x = r.left + r.width * 0.2; x < r.right - r.width * 0.2; x += 4)
        if (document.elementsFromPoint(x, y).some((e) => e.matches('#board polygon.tile'))) onTile++
    return {
      hidden: el.hidden,
      stop: el.dataset.stop,
      x: Math.round(r.left),
      y: Math.round(r.top),
      h: r.height,
      onTile,
      transition: cs.transitionProperty,
      figure: !!el.querySelector('svg.cath[data-framing="full"]'),
    }
  })

test('Cath walks the valley stop by stop and reaches the garden on the solve', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'))
  await page.goto('/runnel/?nohelp')
  await page.waitForSelector('#board .tiles > g.cell')
  await page.waitForTimeout(600)
  const phone = (page.viewportSize()?.width ?? 1000) < 600
  const seen: Array<{ x: number; y: number }> = []
  for (const stop of [0, 1, 2, 3, 4]) {
    await page.evaluate((s) => (window as unknown as { runnelTest: { walkTo: (s: number) => void } }).runnelTest.walkTo(s), stop)
    await expect.poll(async () => (await walker(page)).stop).toBe(String(stop))
    // (her 1.2 s walk there)
    await page.waitForTimeout(1500)
    const w = await walker(page)
    expect(w.hidden).toBe(false)
    expect(w.figure).toBe(true)
    expect(w.h).toBeGreaterThanOrEqual(phone ? 64 : 80)
    expect(w.onTile, JSON.stringify(w)).toBe(0)
    expect(w.transition).toBe('transform')
    seen.push(w)
  }
  // 3 moves or more over the solve (on a phone her route also runs down the right margin under the HUD card)
  const moves = seen.slice(1).filter((p, i) => Math.hypot(p.x - seen[i]!.x, p.y - seen[i]!.y) > 8).length
  expect(moves).toBeGreaterThanOrEqual(3)
  // never under the HUD card
  const hud = await page.locator('.hud').boundingBox()
  for (const w of seen) expect(w.x + 22 <= hud!.x || w.x + 5 >= hud!.x + hud!.width || w.y >= hud!.y + hud!.height - 2, JSON.stringify({ w, hud })).toBe(true)
  // the first stop by the spring house, the last by Bea's garden
  const near = (sel: string, p: { x: number; y: number }) =>
    page.locator(sel).evaluate((e, q) => {
      const r = e.getBoundingClientRect()
      return Math.hypot(Math.max(r.left - q.x, q.x - r.right, 0), Math.max(r.top - q.y, q.y - r.bottom, 0))
    }, p)
  const mid = async (p: { x: number; y: number }) => ({ x: p.x + 14, y: p.y + (phone ? 60 : 90) })
  expect(await near('.spring-house', await mid(seen[0]!))).toBeLessThan(phone ? 140 : 200)
  expect(await near('.bea-garden', await mid(seen[4]!))).toBeLessThan(phone ? 140 : 200)
})

test('under reduced motion she is simply at the next stop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  await page.evaluate(() => (window as unknown as { runnelTest: { walkTo: (s: number) => void } }).runnelTest.walkTo(2))
  await expect.poll(async () => (await walker(page)).stop).toBe('2')
  const w = await walker(page)
  expect(w.transition === 'none' || w.transition === 'all').toBe(true)
  expect(await page.locator('#valley-walker').getAttribute('data-walking')).toBeNull()
})

test('a real solve sends her to the garden', async ({ page }) => {
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve: () => void } }).runnelTest.nearlySolve())
  await page.locator('#board [data-last]').click()
  await expect.poll(async () => (await walker(page)).stop, { timeout: 5000 }).toBe('4')
  await page.waitForTimeout(2500)
  const w = await walker(page)
  expect(w.hidden).toBe(false)
  expect(w.onTile, JSON.stringify(w)).toBe(0)
})
