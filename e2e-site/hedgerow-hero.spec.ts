import { expect, test } from '@playwright/test'

// Plan item 897: Cath is the hero on the 2D field: 72 CSS px or more (a phone too), three or more poses read from
// her mood, a tap rings out her reach within 150 ms, and a leak turns her worried within 500 ms.
type Box = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { events: unknown[]; level: { cols: number; rows: number } } | null
  heroPx(): { h: number; w: number } | null
  heroMood(): string | null
  heroReach(): { range: number; px: number } | null
  cathBox(): Box | null
  place(g: unknown, k: string, c: number, r: number): { ok: boolean }
}
type W = { hedgerow: HG; __t?: { click?: number; ring?: number; leak?: number; worried?: number } }

for (const level of [27, 34]) {
  test(`level ${level}: Cath stands tall, rings her reach on a tap and reacts to a leak`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate((lv) => {
      const stars = Object.fromEntries(Array.from({ length: lv - 1 }, (_, i) => [String(i + 1), 3]))
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [lv]: true }, seen: {}, tips: { all: true } }))
    }, level)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as Partial<W>).hedgerow?.game(), null, { timeout: 60_000 })
    await page.waitForTimeout(1500)
    expect((await page.evaluate(() => (window as unknown as W).hedgerow.heroPx()))!.h).toBeGreaterThanOrEqual(72)
    expect(await page.evaluate(() => (window as unknown as W).hedgerow.heroReach())).toBeNull()

    // The tap: from the click to the first frame her ring is drawn, timed in the page.
    await page.evaluate(() => {
      const w = window as unknown as W
      w.__t = {}
      addEventListener('click', () => (w.__t!.click ??= performance.now()), { capture: true })
      const poll = () => {
        if (w.hedgerow.heroReach() && w.__t!.click !== undefined) w.__t!.ring = performance.now()
        else requestAnimationFrame(poll)
      }
      requestAnimationFrame(poll)
    })
    const box = (await page.evaluate(() => (window as unknown as W).hedgerow.cathBox()))!
    await page.mouse.click(box.x + box.w / 2, box.y + box.h * 0.45)
    await page.waitForFunction(() => (window as unknown as W).__t?.ring !== undefined, null, { timeout: 5_000 })
    const tap = await page.evaluate(() => (window as unknown as W).__t!)
    expect(tap.ring! - tap.click!).toBeLessThan(150)
    const reach = (await page.evaluate(() => (window as unknown as W).hedgerow.heroReach()))!
    // her reach (HERO.reach + 0.25 cells) rings her whole figure
    expect(reach.px * 2).toBeGreaterThan(box.w)
    // and it goes again
    await expect.poll(() => page.evaluate(() => (window as unknown as W).hedgerow.heroReach()), { timeout: 5_000 }).toBeNull()

    // Her poses: a cleared wave (cheer), a leak (worried, timed), a tower going in (plant).
    const seen = new Set<string>()
    const mood = async () => {
      const m = (await page.evaluate(() => (window as unknown as W).hedgerow.heroMood()))!
      seen.add(m)
      return m
    }
    await page.evaluate(() => (window as unknown as W).hedgerow.game()!.events.push({ type: 'cleared', wave: 1, reward: 0 }))
    await expect.poll(mood, { timeout: 5_000, intervals: [50] }).toBe('cheer')
    await expect.poll(mood, { timeout: 5_000 }).toBe('rest')
    await page.evaluate(() => {
      const w = window as unknown as W
      w.__t = { leak: performance.now() }
      w.hedgerow.game()!.events.push({ type: 'leak', x: 1, y: 1, lost: 1 })
      const poll = () => {
        if (w.hedgerow.heroMood() === 'worried') w.__t!.worried = performance.now()
        else requestAnimationFrame(poll)
      }
      requestAnimationFrame(poll)
    })
    await page.waitForFunction(() => (window as unknown as W).__t?.worried !== undefined, null, { timeout: 5_000 })
    const leak = await page.evaluate(() => (window as unknown as W).__t!)
    expect(leak.worried! - leak.leak!).toBeLessThan(500)
    seen.add('worried')
    await expect.poll(mood, { timeout: 5_000 }).toBe('rest')
    await page.evaluate(() => {
      const h = (window as unknown as W).hedgerow
      const g = h.game()!
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) if (h.place(g, 'hedgerow', c, r).ok) return
    })
    await expect.poll(mood, { timeout: 5_000, intervals: [50] }).toBe('plant')
    expect([...seen].filter((m) => m !== 'rest').length).toBeGreaterThanOrEqual(3)
  })
}
