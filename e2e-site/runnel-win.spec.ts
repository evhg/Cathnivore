import { test, expect } from '@playwright/test'
import { openResult } from './helpers/runnel'

// Plan item 37: on a 390x844 phone the win card shows its headline, its primary button and Cath's whole
// medallion without scrolling; the share card and Bea's postcard swipe sideways below. `?shotwin` (the
// screenshot hook) never writes a result.
test('the win card fits its headline, button and medallion in view, and the shot hook saves nothing', async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotwin')
  // Plan item 68: the win shows a strip under the board; the full card opens from it.
  await openResult(page)
  await page.locator('#strip-card').click({ timeout: 10_000 })
  const dlg = page.locator('#dlg-win')
  await expect(dlg).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(700) // the sheet's slide-in
  const vh = page.viewportSize()!.height
  for (const sel of ['#win-title', '#btn-share', '#win-cath']) {
    const box = (await page.locator(sel).boundingBox())!
    expect(box.y, `${sel} top`).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height, `${sel} bottom`).toBeLessThanOrEqual(vh)
  }
  // The keepsakes are one sideways row, below the buttons.
  const share = (await page.locator('#btn-share').boundingBox())!
  const bea = (await page.locator('#win-bea').boundingBox())!
  expect(bea.y).toBeGreaterThan(share.y)
  expect(await page.locator('#win-keepsakes').evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto')
  expect(await page.evaluate(() => localStorage.getItem('runnel:v1'))).toBeNull()
})

// Plan item 47: no keepsake is cut off at rest. A phone shows one whole page with dots; a wide screen both.
test('the keepsakes are whole: one page at a time with dots on a phone, side by side when there is room', async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotwin')
  await openResult(page)
  await page.locator('#strip-card').click({ timeout: 10_000 })
  await expect(page.locator('#dlg-win')).toBeVisible({ timeout: 10_000 })
  // (the card is encoded off the main thread, item 847: 2.4 s idle, over 5 s on a loaded runner)
  await expect(page.locator('#win-card')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(700)
  const m = await page.evaluate(() => {
    const row = document.querySelector('#win-keepsakes')!.getBoundingClientRect()
    const kids = [...document.querySelectorAll('#win-keepsakes .win-card, #win-keepsakes .bea')].map((e) => e.getBoundingClientRect())
    const whole = kids.map((r) => r.left >= row.left - 1 && r.right <= row.right + 1 && r.right <= innerWidth && r.left >= 0)
    const partly = kids.map((r) => r.right > row.left + 1 && r.left < row.right - 1)
    return { whole, partly, pager: !document.querySelector<HTMLElement>('#win-pager')!.hidden }
  })
  // Every keepsake in view is whole: none half in, half out.
  for (let i = 0; i < m.whole.length; i++) if (m.partly[i]) expect(m.whole[i], `keepsake ${i}`).toBe(true)
  if (m.pager) expect(m.partly.filter(Boolean).length).toBe(1)
  else expect(m.whole.every(Boolean)).toBe(true)
})

// Plan item 68: a real solve plays on the board, then a slim strip comes up from the foot: the board stays sharp and
// at least 80% in view, nothing modal opens, the page doesn't scroll, and the strip's text is 12 px or larger.
test('a solve leaves the board in view under a slim result strip', async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  const strip = page.locator('#win-strip')
  await expect(strip).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(800)
  // (plan item 679: at D the postcard drops in from above the field: measured once it has landed)
  await page.waitForFunction(() => document.getElementById('win-strip')!.getAnimations().every((a) => a.playState === 'finished'), null, { timeout: 5000 })
  const m = await page.evaluate(() => {
    const bd = document.getElementById('board')!.getBoundingClientRect()
    const st = document.getElementById('win-strip')!.getBoundingClientRect()
    const over = Math.max(0, Math.min(bd.right, st.right) - Math.max(bd.left, st.left)) * Math.max(0, Math.min(bd.bottom, st.bottom) - Math.max(bd.top, st.top))
    const sizes = [...document.querySelectorAll('#win-strip *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))
    return {
      visible: 1 - over / (bd.width * bd.height),
      modal: !!document.querySelector('dialog[open]'),
      scroll: ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight,
      inView: st.top >= 0 && st.bottom <= innerHeight + 1 && st.left >= -1 && st.right <= innerWidth + 1,
      minFont: Math.min(...sizes),
      cath: document.getElementById('strip-cath')!.getBoundingClientRect().height,
      // Plan item 638: at D the board draws whole above the open strip (its bottom row sat under it)
      desk: matchMedia('(min-width: 1100px) and (min-height: 640px)').matches,
      clearBelow: st.top - Math.max(...[...document.querySelectorAll('#board polygon')].map((c) => c.getBoundingClientRect().bottom)),
    }
  })
  // (plan item 914: at D the postcard is staged on the board's lower third, by design; 'a solve stages its postcard on
  // the board' checks it there. This keeps the phone's: the board 80% or more in view.)
  // Plan item 615: on a phone Cath stands at half length on the result card, 160 px tall
  if (!m.desk) expect(m.visible).toBeGreaterThanOrEqual(0.8)
  expect(m.modal).toBe(false)
  expect(m.scroll).toBeLessThanOrEqual(1)
  expect(m.inView).toBe(true)
  expect(m.minFont).toBeGreaterThanOrEqual(12)
  // The full card is a tap away, and Next moves on and takes the strip with it.
  await openResult(page)
  // Plan item 615: on a phone the open result has Cath at half length, 160 px tall
  if (test.info().project.name.includes('phone')) expect((await page.locator('#strip-cath').boundingBox())!.height).toBeGreaterThanOrEqual(160)
  await page.locator('#strip-card').click()
  await expect(page.locator('#dlg-win')).toBeVisible()
  await page.locator('#btn-next').click()
  await expect(strip).toBeHidden()
})

// Plan item 68: on an upright phone the daily sits in its farm: the spring house above the board, Bea's garden at its
// foot, both on screen, clear of the progress bar and the hint, with no page scroll.
test('the phone daily shows the spring house and Bea\'s garden around the board', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width > 600 || vp.height < 700, 'an upright phone')
  await page.goto('/runnel/?nohelp')
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    const house = r('.spring-house'), garden = r('.bea-garden'), progress = r('.progress'), foot = r('.foot')
    return {
      // (plan item 661: a garden the board reaches keeps to the clear strip beside the tiles, 72 px+)
      house: house.width > 30 && house.top >= 0, garden: garden.width > (document.querySelector('.bea-garden[data-tight]') ? 70 : 100) && garden.bottom <= innerHeight,
      clearOfBar: garden.bottom <= progress.top + 1 && garden.bottom <= foot.top + 1,
      scroll: ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight,
    }
  })
  expect(m).toEqual({ house: true, garden: true, clearOfBar: true, scroll: 0 })
})

// Plan item 68: at D the rail ends on Bea's garden, and the page still doesn't scroll. Plan item 642: at rest the rail
// is today's page only (the garden behind its 'The month' fold, half the rail's old height); opened by keyboard, the
// garden shows and the page still doesn't scroll.
test('the desktop rail ends on Bea\'s garden with no page scroll', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width < 1100 || vp.height < 900, 'the desktop rail with room for the garden')
  await page.goto('/runnel/?nohelp')
  // (plan item 873: a fresh save's page is Bea's sketch and Cath's line, one block, until the first solve)
  await expect(page.locator('#rail-figures > .al-first')).toHaveCount(1)
  await expect(page.locator('.rail-garden')).toBeHidden()
  const rest = (await page.locator('#rail').boundingBox())!.height
  await page.locator('#rail-more > summary').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.rail-garden')).toBeVisible()
  expect(rest).toBeLessThanOrEqual((await page.locator('#rail').boundingBox())!.height * 0.75)
  await expect(page.locator('#rail-plots .plot')).toHaveCount(7)
  expect(await page.evaluate(() => ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight)).toBeLessThanOrEqual(0)
})

// Critique 2026-11-03: the `?shotwin` hook read '0 taps, 41 under par'; it plays as a solve on par.
test('?shotwin shows a solve on par, not zero taps', async ({ page }) => {
  await page.goto('/runnel/?shotwin&nohelp')
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 20_000 })
  const text = await page.evaluate(() => `${document.querySelector('#win-strip')!.textContent} ${document.querySelector('#dlg-win')!.textContent}`)
  expect(text).not.toMatch(/\b0 taps\b|under par/)
  // Plan item 620: the shot shows the board as a solve leaves it, every tile watered (it finished a dry board), and
  // Cath says her solve line, not her greeting
  const m = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.tiles > g.cell')]
    return { cells: cells.length, wet: cells.filter((c) => c.classList.contains('wet')).length, dry: cells.filter((c) => !c.classList.contains('wet') && !c.classList.contains('stone')).length }
  })
  expect(m.cells).toBeGreaterThan(0)
  expect(m.dry).toBe(0)
  await expect(page.locator('#host-line')).toContainText('not a drop spilled')
})

// Bug 2026-11-20: at D a solve's result strip covered Cath's solve line in the valley; the line steps clear of the
// strip (to the rail when no spot beside her is free) and the page still doesn't scroll.
test('at D a solve\'s line is never under the result strip, and the page does not scroll', async ({ page }) => {
  const vp = page.viewportSize()!
  test.skip(vp.width < 1100 || vp.height < 640, 'the desktop valley')
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, seenHelp: true, results: {} })))
  await page.goto('/runnel/?shotsolve')
  await page.locator('[data-last]').waitFor()
  await page.locator('[data-last]').click({ force: true })
  await expect(page.locator('#win-strip')).toBeVisible()
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = document.getElementById('win-strip')!.getBoundingClientRect()
          const say = document.getElementById('valley-say')!
          const b = say.getBoundingClientRect()
          const under = !say.hidden && b.width > 0 && b.left < s.right && s.left < b.right && b.top < s.bottom && s.top < b.bottom
          return { under, scroll: Math.max(0, ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight) }
        }),
      { timeout: 6000 },
    )
    .toEqual({ under: false, scroll: 0 })
})

// Plan item 630: after the finale the result stands clear of Bea's garden, where the solve planted, and today's new
// plant stands in it at hero size (40 px or more); under reduced motion it is there at once (no grow-in to wait for).
test("the solve's result docks clear of Bea's garden and its new plant", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?shotwin&nohelp')
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 20_000 })
  await page.waitForTimeout(400)
  // (plan item 679: the open result shrinks the stage, and the board re-fits above it a frame or more later under load)
  const measure = () => page.evaluate(() => {
    const g = document.querySelector('.bea-garden')!.getBoundingClientRect()
    const s = document.getElementById('win-strip')!.getBoundingClientRect()
    const p = document.querySelector('.bea-crops .is-today svg')?.getBoundingClientRect()
    const meet = g.width > 0 && s.left < g.right && s.right > g.left && s.top < g.bottom && s.bottom > g.top
    // (plan item 642 docked it off the board at D; plan item 914 stages it on the board's lower third, so only the phone's
    // peek is checked off the tiles)
    const cells = [...document.querySelectorAll('.tiles > g.cell')].map((c) => c.getBoundingClientRect())
    const onBoard = innerWidth < 1100 && innerWidth > 600 && cells.some((c) => s.left < c.right && s.right > c.left && s.top < c.bottom && s.bottom > c.top)
    return { meet, onBoard, plant: p ? Math.min(p.width, p.height) : 0, garden: g.width }
  })
  await expect.poll(async () => (await measure()).onBoard, { timeout: 5000 }).toBe(false)
  const m = await measure()
  test.skip(m.garden === 0, 'no valley garden at this size')
  expect(m.meet).toBe(false)
  expect(m.onBoard).toBe(false)
  expect(m.plant).toBeGreaterThanOrEqual(40)
})

// Plan item 896: today's plant in the scene is the day's reward drawn ripe (its fruit showing), not the week clock's
// 'growing' vine, and as drawn it stands 32 px or more (the 'growing' art drew 22 at P and 27 at D at hero size).
test("today's plant in Bea's garden is drawn ripe and 32 px+ tall", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?shotwin&nohelp')
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 20_000 })
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const svg = document.querySelector('.bea-crops .is-today svg')
    const parts = [...(svg?.querySelectorAll('*') ?? [])].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
    const drawn = parts.length ? Math.max(...parts.map((r) => r.bottom)) - Math.min(...parts.map((r) => r.top)) : 0
    return { garden: document.querySelector('.bea-garden')?.getBoundingClientRect().width ?? 0, ripe: !!svg?.classList.contains('ga-ripe'), drawn }
  })
  test.skip(m.garden === 0, 'no valley garden at this size')
  expect(m.ripe).toBe(true)
  expect(m.drawn).toBeGreaterThanOrEqual(32)
})

// Plan item 660: the solve is Bea's moment: she stands beside today's new plant at a readable size (48 px tall at D,
// 28 on a phone; at the valley's grain she was 19 and 11), never over her garden's sign.
test('after a solve Bea stands by the new plant, large enough to read', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?shotwin&nohelp')
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 20_000 })
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const r = (q: string) => document.querySelector(q)?.getBoundingClientRect() ?? null
    const bea = r('.bea-runner'), plant = r('.bea-crops .is-today svg'), sign = r('.bea-garden .farm-sign'), g = r('.bea-garden')
    const meet = (a: DOMRect | null, b: DOMRect | null) => !!a && !!b && b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    // plan item 697: her drawn figure (hair to boots), not her box with its can and margins
    const parts = [...document.querySelectorAll('.bea-runner :is(.ga-hair, .ga-cardi, .ga-leg)')].map((e) => e.getBoundingClientRect())
    const drawn = parts.length ? Math.max(...parts.map((b) => b.bottom)) - Math.min(...parts.map((b) => b.top)) : 0
    return { garden: g?.width ?? 0, h: bea?.height ?? 0, drawn, gap: bea && plant ? plant.left - bea.right : 999, onSign: meet(bea, sign) }
  })
  test.skip(m.garden === 0, 'no valley garden at this size')
  expect(m.h).toBeGreaterThanOrEqual(innerWidthOf(page) >= 1100 ? 48 : 28)
  // Plan item 697: at D the garden is the payoff: Bea 56 px or more as drawn (item 660's box drew her about 30; plan
  // item 979 holds her to a six-year-old beside her mum, 1/1.6 of the valley's Cath, so not item 914's 120)
  if (innerWidthOf(page) >= 1100) expect(m.drawn).toBeGreaterThanOrEqual(56)
  expect(m.gap).toBeLessThanOrEqual(24)
  expect(m.onSign).toBe(false)
})
const innerWidthOf = (page: import('@playwright/test').Page) => page.viewportSize()!.width

// Plan item 854: with motion, the solve's vignette scales the garden 3x while Bea lands, and her tag was placed at that
// size and left under the fence over her legs (1440x900): it is placed again when the garden's ease ends.
for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  test(`at ${vp.width}x${vp.height}, after the vignette, Bea's tag is clear of her`, async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'the desktop valley')
    await page.setViewportSize(vp)
    await page.goto('/runnel/?shotwin&nohelp')
    await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 20_000 })
    await page.waitForFunction(() => !document.querySelector('.bea-garden[data-vignette]'), null, { timeout: 15_000 })
    await page.waitForTimeout(2000)
    const m = await page.evaluate(() => {
      const a = document.querySelector('.bea-garden .farm-sign')?.getBoundingClientRect()
      const b = document.querySelector('.bea-runner')?.getBoundingClientRect()
      return a && b && a.width && b.width ? a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top : null
    })
    test.skip(m === null, 'no garden tag or Bea at this size')
    expect(m).toBe(false)
  })
}

// Plan item 819 (over item 679): at D a daily's result is a postcard laid over the almanac's page in the rail, and the
// solved board keeps the box it was solved in (the postcard under it had the board shrink from 854 px wide to 596 at
// 1440x900). Whole on screen, today's crop 80 px or more, buttons 44 px tall, nothing clipped, clear of the board's
// tiles, Bea's garden and Cath. On a phone it stays the strip.
for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1280, height: 720 }, { width: 1100, height: 700 }]) {
  test(`at ${vp.width}x${vp.height} the solve keeps the board in place, the postcard on its lower third`, async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'the desktop valley')
    await page.setViewportSize(vp)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const boardBox = () => page.evaluate(() => {
      const ps = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
      return [Math.min(...ps.map((r) => r.left)), Math.min(...ps.map((r) => r.top)), Math.max(...ps.map((r) => r.right)), Math.max(...ps.map((r) => r.bottom))]
    })
    await page.goto('/runnel/?nohelp')
    await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
    await page.waitForTimeout(600)
    const before = await boardBox()
    // (1100x700 scrolls 33 px before any solve, its foot under the rail: the solve must add none)
    const scroll0 = await page.evaluate(() => ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight)
    await page.goto('/runnel/?shotwin&nohelp')
    // (plan item 914: the postcard lies on the board, not over the almanac)
    const card = page.locator('#win-strip[data-onboard]')
    await card.waitFor({ state: 'visible', timeout: 20_000 })
    const measure = () => page.evaluate((scroll0) => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect()
      const meet = (a: DOMRect, b: DOMRect) => b.width > 0 && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1
      const s = r('#win-strip')
      const el = document.getElementById('win-strip')!
      const cells = [...document.querySelectorAll('.tiles > g.cell')].map((c) => c.getBoundingClientRect())
      const cath = document.querySelector<HTMLElement>('#valley-cath')
      const say = document.querySelector<HTMLElement>('#valley-say:not([hidden])')
      return {
        inside: s.left >= 0 && s.top >= 0 && s.right <= innerWidth && s.bottom <= innerHeight,
        clipped: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
        cath: !!cath && meet(s, cath.getBoundingClientRect()),
        say: !!say && meet(s, say.getBoundingClientRect()),
        garden: meet(s, r('.bea-garden')),
        spring: meet(s, r('.spring-house')),
        inBoard: s.left >= r('#board').left - 1 && s.right <= r('#board').right + 1 && s.top >= r('#board').top - 1 && s.bottom <= r('#board').bottom + 1,
        lowerHalf: s.top >= r('#board').top + r('#board').height * 0.33,
        wide: s.width >= 520,
        tiles: cells.some((c) => meet(s, c as DOMRect)),
        scrollAdded: ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) - innerHeight > scroll0,
        // plan item 963: where the card lands at the board's foot, the tiles settle up above it and no tile is under it
        settled: document.querySelector('.stage')!.hasAttribute('data-card-room'),
      }
    }, scroll0)
    await expect.poll(async () => { const m = await measure(); return { ...m, tiles: m.tiles === !m.settled, settled: undefined } }, { timeout: 8000 }).toEqual({ inside: true, clipped: false, cath: false, say: false, garden: false, spring: false, inBoard: true, lowerHalf: true, wide: true, tiles: true, scrollAdded: false, settled: undefined })
    const after = await boardBox()
    // (item 819: the board keeps its box; item 963: settled above the card, its tiles keep their top and centre)
    if ((await measure()).settled) {
      expect(Math.abs(after[1]! - before[1]!), 'board top moved').toBeLessThanOrEqual(12)
      expect(Math.abs((after[0]! + after[2]!) / 2 - (before[0]! + before[2]!) / 2), 'board centre moved').toBeLessThanOrEqual(4)
    } else for (let i = 0; i < 4; i++) expect(Math.abs(after[i]! - before[i]!), `board edge ${i} moved`).toBeLessThanOrEqual(2)
    // Plan item 1001: it lands folded, a low strip (the board's room is the strip's); More opens the postcard over the
    // board's lower rows, and the board keeps its size
    expect(await card.evaluate((el) => el.hasAttribute('data-peek'))).toBe(true)
    expect((await card.boundingBox())!.height).toBeLessThanOrEqual(130)
    const room = await page.evaluate(() => document.querySelector<HTMLElement>('.stage')!.style.getPropertyValue('--card-room'))
    await page.locator('#strip-more').click()
    await expect(card).not.toHaveAttribute('data-peek', '')
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('.stage')!.style.getPropertyValue('--card-room'))).toBe(room)
    expect(Math.min((await page.locator('#strip-plant svg').boundingBox())!.width, (await page.locator('#strip-plant svg').boundingBox())!.height)).toBeGreaterThanOrEqual(80)
    for (const b of await page.locator('#win-strip .strip-actions .btn:visible').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
}

// Plan item 748: the strip's quiet keys ('Your card', 'Play practice') stand off the strip by a rim of 3:1 or more
// (non-text contrast), day and night; their beige fill alone was under it.
for (const scheme of ['light', 'dark'] as const) {
  test(`the strip's quiet keys have a 3:1 edge (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/runnel/?shotwin&nohelp')
    await openResult(page)
    await expect(page.locator('#strip-card')).toBeVisible({ timeout: 10_000 })
    const ratio = await page.evaluate(() => {
      const rgb = (s: string) => (s.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
      const lum = ([r = 0, g = 0, b = 0]: number[]) => {
        const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const strip = lum(rgb(getComputedStyle(document.querySelector('.win-strip')!).backgroundColor))
      return [...document.querySelectorAll<HTMLElement>('.strip-actions .btn-quiet:not([hidden])')].map((b) => {
        // (no rim: the key's own fill is its edge)
        const cs = getComputedStyle(b)
        const rim = lum(rgb(cs.boxShadow === 'none' ? cs.backgroundColor : cs.boxShadow))
        return (Math.max(rim, strip) + 0.05) / (Math.min(rim, strip) + 0.05)
      })
    })
    expect(ratio.length).toBeGreaterThan(0)
    for (const r of ratio) expect(r).toBeGreaterThanOrEqual(3)
  })
}

// Plan item 847 (after item 786): the solve pays off at Bea's garden before the result, on every screen. The water
// lights the fields in their distance from the spring, then the garden steps up as a vignette (25% of the board's width
// or more, wholly in view, the result still hidden), and the result rises 1.4-2.5 s after the solving tap.
test("the solve plays out field by field into Bea's garden before the result", async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotsolve')
  // Measured when the vignette begins, its step-up run to the end (a sample a set time after the tap read a half-grown
  // garden on a loaded CI runner).
  await page.locator('[data-last]').waitFor()
  await page.evaluate(() => {
    type Beat = { share: number; inView: boolean; strip: boolean }
    const w = window as unknown as { __beat: Promise<Beat> }
    const gEl = document.querySelector<HTMLElement>('.bea-garden')!
    const strip = document.getElementById('win-strip')!
    w.__beat = new Promise((done) => {
      new MutationObserver((_, o) => {
        if (!gEl.hasAttribute('data-vignette')) return
        o.disconnect()
        for (const a of gEl.getAnimations()) a.finish()
        const g = gEl.getBoundingClientRect()
        const bd = document.getElementById('board')!.getBoundingClientRect()
        done({ share: g.width / bd.width, inView: g.left >= 0 && g.top >= 0 && g.right <= innerWidth && g.bottom <= innerHeight, strip: strip.hidden })
      }).observe(gEl, { attributes: true, attributeFilter: ['data-vignette'] })
    })
  })
  await page.locator('[data-last]').click()
  const m = await page.evaluate(() => (window as unknown as { __beat: Promise<{ share: number; inView: boolean; strip: boolean }> }).__beat)
  expect(m.share).toBeGreaterThanOrEqual(0.25)
  expect(m.inView, JSON.stringify(m)).toBe(true)
  expect(m.strip, JSON.stringify(m)).toBe(true)
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 10_000 })
  const solve = await page.evaluate(() => {
    const r = (window as unknown as { __runnelSolve: { fields: Array<{ index: number; depth: number; ms: number }>; cardMs: number; skipped: boolean } }).__runnelSolve
    const cells = [...document.querySelectorAll('#board .cell')]
    // each field's water, as drawn: its surge's delay
    const drawn = r.fields.map((f) => parseFloat(getComputedStyle(cells[f.index]!.querySelector('.water')!).animationDelay) || 0)
    return { ...r, drawn }
  })
  expect(solve.fields.length).toBeGreaterThan(4)
  expect(new Set(solve.fields.map((f) => f.depth)).size).toBeGreaterThan(2)
  // the light time rises with the water's distance from the spring, in the record and on the board
  for (const [i, f] of solve.fields.entries())
    for (const [j, g] of solve.fields.entries()) {
      if (f.depth >= g.depth) continue
      expect(f.ms).toBeLessThan(g.ms)
      expect(solve.drawn[i]!).toBeLessThan(solve.drawn[j]!)
    }
  expect(Math.max(...solve.fields.map((f) => f.ms))).toBeLessThanOrEqual(420)
  expect(solve.skipped).toBe(false)
  // (plan item 914: the card rises by 1.5 s and has landed by about 2.1 s: bloom and settle in 1.2-2.2 s)
  expect(solve.cardMs).toBeGreaterThanOrEqual(900)
  expect(solve.cardMs).toBeLessThanOrEqual(1600)
  // the vignette ends as the result rises
  await expect(page.locator('.bea-garden[data-vignette]')).toHaveCount(0)
  await expect(page.locator('body[data-garden-moment]')).toHaveCount(0)
})

test('a tap skips the solve straight to the result', async ({ page }) => {
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  await page.waitForTimeout(400)
  const skip = await page.evaluate(() => {
    const t = performance.now()
    // (the skip reveals the result in the same task: measured to its return, not to a frame a loaded runner may drop)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    const r = (window as unknown as { __runnelSolve: { cardMs: number; skipped: boolean } }).__runnelSolve
    return { after: performance.now() - t, visible: !document.getElementById('win-strip')!.hidden, skipped: r.skipped, cardMs: r.cardMs }
  })
  expect(skip.skipped).toBe(true)
  expect(skip.visible).toBe(true)
  // (the plan's 300 ms: the reveal takes 60-100 ms on an idle machine; a runner loaded with other specs read up to
  // 375 ms, so the bound here is the regression catch, not the budget: the inline share card read 300+ alone)
  expect(skip.after).toBeLessThanOrEqual(450)
  expect(skip.cardMs).toBeLessThan(1400)
  await expect(page.locator('.bea-garden[data-vignette]')).toHaveCount(0)
})

test('under reduced motion a solve has no garden vignette', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 10_000 })
  await expect(page.locator('.bea-garden[data-vignette]')).toHaveCount(0)
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.bea-garden')!).scale)).toMatch(/^(none|1)$/)
  // the result cross-fades in: opacity only, no slide
  const anim = await page.evaluate(() => {
    const s = document.getElementById('win-strip')!
    const anims = s.getAnimations().filter((a): a is CSSAnimation => 'animationName' in a)
    return { names: anims.map((a) => a.animationName), kf: anims.flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)))) }
  })
  expect(anim.names.some((n) => ['strip-fade', 'onboard-fade'].includes(n))).toBe(true)
  for (const p of anim.kf) expect(p).toBe('opacity')
  // Plan item 786: once Bea has run out, her garden's tag stands clear of her (it went back over her head once the
  // board stepped up off the garden: placed against tiles only, measured before the garden had grown)
  await expect.poll(() => page.evaluate(() => {
    const a = document.querySelector('.bea-garden .farm-sign')!.getBoundingClientRect()
    const b = document.querySelector('.bea-runner')?.getBoundingClientRect()
    return !!b && b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  }), { timeout: 3000 }).toBe(false)
  await page.waitForTimeout(800)
  expect(await page.evaluate(() => {
    const a = document.querySelector('.bea-garden .farm-sign')!.getBoundingClientRect()
    const b = document.querySelector('.bea-runner')!.getBoundingClientRect()
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  })).toBe(false)
})

// Plan item 786: at D the result, once it has landed, meets neither Bea's garden nor the spring house, and is whole on
// screen (plan item 914: it lies inside the board's box, on its lower third; the board no longer steps up for it).
for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1100, height: 700 }]) {
  test(`at ${vp.width}x${vp.height} the landed result meets neither the board nor the garden`, async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'the desktop valley')
    await page.setViewportSize(vp)
    await page.goto('/runnel/?nohelp&shotsolve')
    await page.locator('[data-last]').click()
    await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 10_000 })
    await page.waitForTimeout(1500)
    const m = await page.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect()
      const meet = (a: DOMRect, b: DOMRect) => b.width > 0 && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1
      const s = r('#win-strip')
      const b = r('#board')
      return { inBoard: s.left >= b.left - 1 && s.right <= b.right + 1 && s.top >= b.top - 1 && s.bottom <= b.bottom + 1, garden: meet(s, r('.bea-garden')), spring: meet(s, r('.spring-house')), whole: s.top >= 0 && s.left >= 0 && s.bottom <= innerHeight + 1 && s.right <= innerWidth + 1 }
    })
    expect(m).toEqual({ inBoard: true, garden: false, spring: false, whole: true })
  })
}

// Plan item 801: on an upright phone the solve is staged on the whole board: the board keeps 85% of the screen's width
// through the moment (it shrank to about 180 px as the result rose), the result rises 1.2-2.0 s after the last tap as a
// peek of 140 px or less with Bea's garden clear above it, a tap opens it for the buttons and a drag down folds it.
test('on an upright phone the solve keeps the whole board, and the result peeks under it', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'the upright phone')
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  const t0 = Date.now()
  const drawn = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll('#board polygon.tile')].map((c) => c.getBoundingClientRect())
    return (Math.max(...cells.map((c) => c.right)) - Math.min(...cells.map((c) => c.left))) / innerWidth
  })
  let shown = 0
  for (let i = 0; i < 30; i++) {
    expect(await drawn(), `board width at ${Date.now() - t0} ms`).toBeGreaterThanOrEqual(0.85)
    if (!shown && (await page.locator('#win-strip').isVisible())) shown = Date.now() - t0
    if (shown && Date.now() - t0 > shown + 1500) break
    await page.waitForTimeout(120)
  }
  expect(shown).toBeGreaterThanOrEqual(1200)
  await page.waitForFunction(() => document.getElementById('win-strip')!.getAnimations().every((a) => a.playState === 'finished'), null, { timeout: 5000 })
  const rest = await page.evaluate(() => {
    const s = document.getElementById('win-strip')!.getBoundingClientRect()
    const g = document.querySelector('.bea-garden')!.getBoundingClientRect()
    const stage = document.querySelector('.stage')!.getBoundingClientRect()
    return { h: s.height, roomy: document.getElementById('win-strip')!.hasAttribute('data-roomy'), clear: s.top - stage.bottom, garden: g.width > 0 && g.bottom <= s.top && g.top >= 0, actions: getComputedStyle(document.querySelector('.strip-actions')!).display }
  })
  // (plan item 819: with room under the board the peek carries her line too, and still stands clear of the board's frame)
  if (rest.roomy) expect(rest.clear).toBeGreaterThanOrEqual(8)
  else expect(rest.h).toBeLessThanOrEqual(140)
  expect(rest.garden).toBe(true)
  // Plan item 950: a daily's peek is a postcard to send: Share shows without a tap (44 px+, whole on screen), the
  // other keys wait under 'More'; today's crop stands as a 64 px stamp naming it; no tile reaches under the card
  const daily = await page.locator('#strip-plant:not([hidden])').count()
  if (daily) {
    const pc = await page.evaluate(() => {
      const share = document.getElementById('strip-share')!.getBoundingClientRect()
      const svg = document.querySelector('#strip-plant svg')!.getBoundingClientRect()
      const top = document.getElementById('win-strip')!.getBoundingClientRect().top
      const tiles = [...document.querySelectorAll('#board polygon.tile')].map((c) => c.getBoundingClientRect().bottom)
      return { share: [share.height, share.bottom], svg: [svg.width, svg.height], name: document.querySelector('#strip-plant .sp-cap b')!.textContent, card: getComputedStyle(document.getElementById('strip-card')!).display, tiles: Math.max(...tiles), top }
    })
    const ps = JSON.stringify(pc)
    expect(pc.share[0], ps).toBeGreaterThanOrEqual(44)
    expect(pc.share[1], ps).toBeLessThanOrEqual(844)
    expect(pc.svg[0], ps).toBeGreaterThanOrEqual(64)
    expect(pc.svg[1], ps).toBeGreaterThanOrEqual(64)
    expect(pc.name, ps).toMatch(/^a \w+/)
    expect(pc.card, ps).toBe('none')
    expect(pc.tiles, ps).toBeLessThanOrEqual(pc.top)
    await page.locator('#strip-share').focus()
    await expect(page.locator('#strip-share')).toBeFocused()
  } else expect(rest.actions).toBe('none')
  expect(await drawn()).toBeGreaterThanOrEqual(0.85)
  // a tap on the peek opens it; its key says so
  await page.locator('#strip-title').click()
  await expect(page.locator('#strip-share')).toBeVisible()
  await expect(page.locator('#strip-more')).toHaveAttribute('aria-expanded', 'true')
  // a drag down folds it back
  const b = (await page.locator('#strip-eyebrow').boundingBox())!
  await page.mouse.move(b.x + 10, b.y + 5)
  await page.mouse.down()
  await page.mouse.move(b.x + 10, b.y + 80, { steps: 5 })
  await page.mouse.up()
  await expect(page.locator('#win-strip[data-peek]')).toHaveCount(1)
  await expect(page.locator('#strip-card')).toBeHidden()
})

// Plan item 914: at D the solved day is staged on the board: the bloom runs from the spring 60 ms or less a field, and
// the postcard settles inside the board's box within 2.5 s of the solving tap (1.2-2.2 s bloom and settle), its keys
// focusable; under reduced motion it shows at once. The rail stays the almanac.
test('a solve stages its postcard on the board within 2.5 s', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1100, 'the desktop board')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  const t0 = Date.now()
  await page.waitForFunction(() => {
    const el = document.getElementById('win-strip')!
    return !el.hidden && el.hasAttribute('data-onboard') && el.getAnimations().every((a) => a.playState === 'finished')
  }, null, { timeout: 8000, polling: 50 })
  const m = await page.evaluate(() => {
    const s = document.getElementById('win-strip')!.getBoundingClientRect()
    const b = document.getElementById('board')!.getBoundingClientRect()
    const solve = (window as unknown as { __runnelSolve: { fields: Array<{ depth: number; ms: number }>; cardMs: number } }).__runnelSolve
    return { inBoard: s.left >= b.left - 1 && s.right <= b.right + 1 && s.top >= b.top - 1 && s.bottom <= b.bottom + 1, width: s.width, cardMs: solve.cardMs, perField: Math.max(...solve.fields.map((f) => f.ms / Math.max(1, f.depth))), almanac: !!document.getElementById('almanac-head')?.getBoundingClientRect().height }
  })
  expect(m.inBoard).toBe(true)
  expect(m.width).toBeGreaterThanOrEqual(520)
  expect(m.perField).toBeLessThanOrEqual(60)
  // (the card's own landing is 620 ms after it rises: landed by 2.2 s on the page's clock)
  expect(m.cardMs + 620).toBeGreaterThanOrEqual(1200)
  expect(m.cardMs + 620).toBeLessThanOrEqual(2200)
  expect(Date.now() - t0, 'landed within 2.5 s (wall clock, with the test overhead)').toBeLessThanOrEqual(4000)
  expect(m.almanac).toBe(true)
  // (plan item 1001: folded, Share and More are its keys; More opens the rest)
  await page.locator('#strip-more').click()
  for (const id of ['strip-share', 'strip-card', 'strip-next']) {
    await page.locator(`#${id}`).focus()
    await expect(page.locator(`#${id}`)).toBeFocused()
  }
})

test('under reduced motion the on-board postcard shows at once', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1100, 'the desktop board')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  await expect(page.locator('#win-strip[data-onboard]')).toBeVisible({ timeout: 2000 })
  const solve = await page.evaluate(() => (window as unknown as { __runnelSolve: { cardMs: number } }).__runnelSolve.cardMs)
  expect(solve).toBeLessThanOrEqual(400)
  // (a fade of 200 ms or less: the site's reduced-motion floor sets it to 1 ms)
  expect(await page.locator('#win-strip').evaluate((el) => parseFloat(getComputedStyle(el).animationDuration))).toBeLessThanOrEqual(0.2)
})

// Plan item 914: Bea's run out is the solve's other half: once in her garden she stands 56 px+ drawn at D and 36 px+
// on a phone (item 914's 120 and 70 stood her 1.5x her mum: plan item 979 brought her to the valley's scale, 1/1.6 of
// Cath's walker, runnel-bea.spec.ts), and the result card never covers her.
test('after a solve Bea stands 56 px+ at D, 36 px+ on a phone, clear of the card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/runnel/?nohelp&shotsolve')
  await page.locator('[data-last]').click()
  await page.locator('#win-strip').waitFor({ state: 'visible', timeout: 10_000 })
  await page.waitForTimeout(600)
  const m = await page.evaluate(() => {
    const bea = document.querySelector('.bea-runner')
    const parts = [...(bea?.querySelectorAll('svg *:not(g):not(title)') ?? [])].filter((e) => !e.closest('.ga-water') && !e.classList.contains('ga-soil')).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
    const top = Math.min(...parts.map((r) => r.top))
    const bottom = Math.max(...parts.map((r) => r.bottom))
    const left = Math.min(...parts.map((r) => r.left))
    const right = Math.max(...parts.map((r) => r.right))
    const s = document.getElementById('win-strip')!.getBoundingClientRect()
    return { drawn: bottom - top, desk: matchMedia('(min-width: 1100px) and (min-height: 640px)').matches, card: left < s.right && right > s.left && top < s.bottom && bottom > s.top, garden: document.querySelector('.bea-garden')!.getBoundingClientRect().width }
  })
  test.skip(m.garden === 0, 'no valley garden at this size')
  expect(m.drawn).toBeGreaterThanOrEqual(m.desk ? 56 : 36)
  expect(m.card).toBe(false)
})
