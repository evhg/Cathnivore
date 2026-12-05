import { expect, test, type Page } from '@playwright/test'

// Plan item 789: every stop on the act map names its state (`data-state` locked, next or cleared) and wears its own
// look (a locked landmark is filtered grey, a cleared one is not); each name stays with its coin (under it at D, beside it on the phone's road); and the stop a win
// opens is a 600 ms moment: Hollowell's grey wash fades off its coin while the trodden road inks in to it from the
// stop she cleared (reduced motion: the wash's fade alone).
const seed = async (page: Page, won: number) => {
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate((won) => {
    const stars: Record<string, number> = {}
    const seenBefore: Record<string, boolean> = {}
    for (let i = 1; i <= 30; i++) seenBefore[i] = true
    for (let i = 1; i <= won; i++) stars[i] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: { all: true }, bank: {} }))
    localStorage.setItem('hedgerow:fog:v1', '2')
  }, won)
  await page.reload()
  await page.waitForSelector('#screen-select .node[data-level="14"]')
  await page.waitForTimeout(1500)
}

test('each stop names its state, locked and cleared look apart, names stay by their coins', async ({ page }) => {
  await seed(page, 13)
  const r = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#screen-select .node')]
      .filter((b) => +b.dataset.level! >= 11 && +b.dataset.level! <= 20)
      .map((b) => {
        const c = b.querySelector('.level-num')!.getBoundingClientRect()
        const n = b.querySelector('.level-name')!.getBoundingClientRect()
        return {
          id: +b.dataset.level!,
          state: b.dataset.state,
          filter: getComputedStyle(b.querySelector('.level-landmark')!).filter,
          dx: Math.abs(c.left + c.width / 2 - (n.left + n.width / 2)),
          edge: Math.max(0, n.left - c.right, c.left - n.right, n.top - c.bottom, c.top - n.bottom),
        }
      }),
  )
  expect(r.map((s) => s.state)).toEqual(['cleared', 'cleared', 'cleared', 'next', ...Array(6).fill('locked')])
  const locked = r.find((s) => s.state === 'locked')!.filter
  const cleared = r.find((s) => s.state === 'cleared')!.filter
  // (plan item 874: the locked landmark is muted, not grey)
  expect(locked).toContain('saturate')
  expect(cleared).not.toContain('saturate')
  const vertical = (page.viewportSize()?.width ?? 0) < 600
  for (const s of r) {
    // (the plan's 70 px between centres can't hold with 110 px coins at D: there the name sits centred under its coin
    // with only the star rosette between; on the phone's snaking road it sits beside its coin, its near edge close)
    expect(s.edge, `level ${s.id}`).toBeLessThanOrEqual(vertical ? 16 : 40)
    if (!vertical) expect(s.dx, `level ${s.id}`).toBeLessThanOrEqual(12)
  }
})

test('a win opens the next stop: the grey washes off and the road inks in', async ({ page }) => {
  await seed(page, 13)
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1000)
  await page.evaluate(() => (window as unknown as { hedgerow: { mapWin: (id: number) => void } }).hedgerow.mapWin(14))
  const at = (t: number) =>
    page.evaluate((t) => {
      for (const a of document.getAnimations()) {
        a.pause()
        a.currentTime = t
      }
      const stop = document.querySelector<HTMLElement>('#screen-select .node.opening')
      const wash = stop?.querySelector('.open-wash')
      const lane = document.querySelector<SVGSVGElement>('.trail-path[data-fresh]')
      const walked = lane?.querySelector('.lane-walked')
      return {
        level: stop?.dataset.level,
        state: stop?.dataset.state,
        wash: wash ? +getComputedStyle(wash).opacity : null,
        dash: walked ? parseFloat(getComputedStyle(walked).strokeDasharray) : null,
        from: lane ? parseFloat(lane.style.getPropertyValue('--ink-from')) : null,
        to: lane ? parseFloat(lane.style.getPropertyValue('--ink-to')) : null,
      }
    }, t)
  const start = await at(300)
  const mid = await at(600)
  const end = await at(900)
  expect(start.level).toBe('15')
  expect(start.state).toBe('next')
  expect(start.wash).toBeGreaterThan(0.95)
  expect(mid.wash).toBeGreaterThan(0.05)
  expect(mid.wash).toBeLessThan(0.95)
  expect(end.wash).toBeLessThan(0.02)
  expect(start.from!).toBeGreaterThan(50)
  expect(start.to! - start.from!).toBeGreaterThan(60)
  expect(start.dash).toBeCloseTo(start.from!, 0)
  expect(mid.dash!).toBeGreaterThan(start.from! + 10)
  expect(mid.dash!).toBeLessThan(end.dash! - 10)
  expect(end.dash).toBeCloseTo(end.to!, 0)
})

test('under reduced motion the opening is the wash fading alone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page, 13)
  await page.evaluate(() => (window as unknown as { hedgerow: { mapWin: (id: number) => void } }).hedgerow.mapWin(14))
  const r = await page.evaluate(() => {
    const stop = document.querySelector('#screen-select .node.opening')!
    const names = (el: Element | null | undefined) => (el ? el.getAnimations().map((a) => (a as CSSAnimation).animationName) : [])
    return {
      wash: names(stop.querySelector('.open-wash')),
      coin: names(stop.querySelector('.level-num')),
      landmark: names(stop.querySelector('.level-landmark')),
      lane: names(document.querySelector('.trail-path[data-fresh] .lane-walked')),
    }
  })
  expect(r.wash).toEqual(['wash-off'])
  expect(r.coin).not.toContain('coin-open')
  expect(r.landmark).not.toContain('landmark-open')
  expect(r.lane).toEqual([])
})
