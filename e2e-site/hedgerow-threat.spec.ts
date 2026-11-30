import { expect, test } from '@playwright/test'

// Plan item 782: each round ahead in Coming up carries a threat gauge: its health against what the field can deal it
// as it crosses (threat.ts, unit-tested in tests/hedgerow-threat.test.ts). l27 round 16 on an empty field leaks; a
// field of towers brings it down, and the card's data-threat and word follow the same computation.
type Threat = { level: 'ok' | 'tight' | 'over'; ratio: number }
type G = { wave: number; marks: number; level: { rows: number; cols: number; towers: string[] }; towers: unknown[] }
type W = { hedgerow?: { game: () => G | null; place: (g: G, k: string, c: number, r: number) => { ok: boolean }; threat: (w: number) => Threat } }

test('Coming up weighs each round against the field', async ({ page, isMobile }, info) => {
  await page.goto('/hedgerow/?2d&sandbox=1&level=27')
  await page.waitForFunction(() => !!(window as unknown as W).hedgerow?.game(), null, { timeout: 30_000 })
  await page.evaluate(() => {
    const auto = document.querySelector<HTMLButtonElement>('#btn-auto')
    if (auto?.getAttribute('aria-pressed') === 'true') auto.click()
    ;(window as unknown as W).hedgerow!.game()!.wave = 1
  })
  const phone = isMobile || info.project.name.includes('phone')
  if (phone) await page.locator('.drawer-handle').click()
  const first = page.locator('.round-strip .round-chip').first()
  await expect(first.locator('.round-no')).toHaveText('16')
  // nothing on the field deals damage: it leaks
  await expect(first).toHaveAttribute('data-threat', 'over')
  await expect(first.locator('.threat-word')).toHaveText('Leaks')
  // where a short desktop column dropped the gauges, a leaking round keeps a red top edge on its card
  const edge = await first.evaluate((li) => {
    const g = li.querySelector('.round-threat')!
    return { dropped: g.classList.contains('fit-dropped'), shadow: getComputedStyle(li.querySelector('.round-chip-btn')!).boxShadow }
  })
  if (edge.dropped) expect(edge.shadow).toMatch(/inset.*0px 4px 0px|0px 4px 0px.*inset/)
  // each round's lead vehicle is drawn 28 px wide or more (24 on a phone)
  // (polled: each car is an image sized by its height, so it is 0 wide until it decodes; skipped when a short desktop
  // column dropped the whole tabbed card, which it does before the round's own ticket)
  const leads = page.locator('.round-strip .round-convoy .chip-icon')
  await expect(leads).toHaveCount(3)
  const cardShown = await page.locator('.field-tabs').evaluate((e) => !e.classList.contains('fit-dropped'))
  if (cardShown) await expect.poll(() => leads.evaluateAll((els) => Math.min(...els.map((e) => e.getBoundingClientRect().width)))).toBeGreaterThanOrEqual(phone ? 24 : 28)
  // Cath names the round and what to build for it (a phone's sheet has the room; a short desktop column drops it)
  const say = page.locator('.field-intel .forecast-say')
  await expect(say).toHaveCount(1)
  await expect(say).toHaveAttribute('data-threat', 'over')
  await expect(say).toContainText(/^Cath Round \d+ would leak as things stand\. \S/)
  if (phone) await expect(say).toBeVisible()
  else {
    const shown = await say.evaluate((e) => !e.classList.contains('fit-dropped'))
    if (shown) {
      // shown only when it fits the column whole
      const r = await say.evaluate((e) => ({ b: e.getBoundingClientRect().bottom, pb: e.closest('.panel')!.getBoundingClientRect().bottom }))
      expect(r.b).toBeLessThanOrEqual(r.pb)
    }
  }
  // build a field, then the card matches the computation for round 16 (the Round Book numbers it: wave index 2)
  const want = await page.evaluate(() => {
    const hg = (window as unknown as W).hedgerow!
    const g = hg.game()!
    const before = hg.threat(2).ratio
    let n = 0
    for (let r = 0; r < g.level.rows && n < 10; r++)
      for (let c = 0; c < g.level.cols && n < 10; c++) if (hg.place(g, g.level.towers[n % g.level.towers.length]!, c, r).ok) n++
    const t = hg.threat(2)
    return { n, before, ...t }
  })
  expect(want.n).toBeGreaterThan(0)
  expect(want.ratio).toBeLessThan(want.before)
  if (phone && !(await first.isVisible())) await page.locator('.drawer-handle').click()
  await expect(first).toHaveAttribute('data-threat', want.level)
  await expect(first.locator('.threat-word')).toHaveText({ ok: 'Holds', tight: 'Tight', over: 'Leaks' }[want.level])
  // the word is visible and whole, when the column has room for the gauges (a short desktop drops them first)
  if (await first.locator('.round-threat').evaluate((e) => !!e.closest('.fit-dropped'))) return
  const w = await first.locator('.threat-word').evaluate((e) => ({ w: e.getBoundingClientRect().width, sw: e.scrollWidth, cw: e.clientWidth, fs: parseFloat(getComputedStyle(e).fontSize) }))
  expect(w.w).toBeGreaterThan(20)
  expect(w.sw).toBeLessThanOrEqual(w.cw + 1)
  expect(w.fs).toBeGreaterThanOrEqual(12)
})
