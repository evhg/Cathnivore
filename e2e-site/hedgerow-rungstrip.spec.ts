import { expect, test } from '@playwright/test'

// Plan item 988: under Fleet rules a lorry is a one-layer shell that pops into the rung under it, so the lane's
// front vehicle carries a strip of its rungs still to pop, one segment each in its colour: a box lorry six (lorry,
// Same-Day, pickup, van, hatchback, courier), a Same-Day van five. Vehicles waiting in the gate's column carry none.
type Bar = { id: number; front: boolean; rungs: number; x: number; y: number; w: number; h: number }
type HG = { game(): { enemies: Array<{ id: number; kind: string }> } | null; spawn(kind: string, dist: number): void; freeze(): void; field2d(): { bars: Bar[] } | null }

for (const [kind, rungs] of [['lorry', 6], ['sprinter', 5]] as const)
  test(`the lane's front ${kind} shows its ${rungs} rungs to pop (2D)`, async ({ page }) => {
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(() => {
      const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3]))
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } }))
    })
    await page.goto('/hedgerow/?sandbox=1&2d&level=27')
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate((k) => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      h.spawn(k, 10)
      h.freeze()
    }, kind)
    const read = () => page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.field2d()?.bars.filter((b) => b.front) ?? [])
    await expect.poll(async () => (await read()).length, { timeout: 30_000 }).toBeGreaterThan(0)
    const bars = await read()
    expect(bars.map((b) => b.rungs)).toContain(rungs)
    for (const b of bars) expect(b.h, 'the strip is 5 px or more').toBeGreaterThanOrEqual(5)
  })
