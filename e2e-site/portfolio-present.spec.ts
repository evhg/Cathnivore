import { test, expect } from '@playwright/test'

// Plan item 454: at D Cath stands beside the wall of work at its height; pointing at or focusing a print plays it,
// and she turns to it, points, and names it in one line; a live line under the stats says when the release shipped.
test('Cath presents the print you point at', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'the desktop wall')
  await page.goto('/')
  await page.waitForTimeout(2000)
  const geo = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    const cards = [...document.querySelectorAll('.hero-show .show-card')].map((e) => e.getBoundingClientRect())
    const top = Math.min(...cards.map((c) => c.top))
    const bottom = Math.max(...cards.map((c) => c.bottom))
    const right = Math.max(...cards.map((c) => c.right))
    const cath = r('#hero-cath')
    return { overlap: (Math.min(bottom, cath.bottom) - Math.max(top, cath.top)) / (bottom - top), clear: cath.left - right, scroll: document.documentElement.scrollWidth - innerWidth }
  })
  expect(geo.overlap, JSON.stringify(geo)).toBeGreaterThanOrEqual(0.6)
  expect(geo.clear).toBeGreaterThanOrEqual(0)
  expect(geo.scroll).toBeLessThanOrEqual(0)

  const say = page.locator('#show-say .show-say-text')
  // Plan item 715: before anyone points, she presents the print that plays in its turn, and names it
  const touring = (await page.locator('[data-playing]').getAttribute('data-playing', { timeout: 8000 }))!
  await expect(page.locator('#hero-cath')).toHaveAttribute('data-facing', touring)
  await expect(page.locator('#hero-cath svg.cath')).toHaveClass(/cath-pose-point/)
  await expect(say).not.toContainText('Pick one')
  await page.locator('.show-c').hover()
  await expect(page.locator('#hero-cath')).toHaveAttribute('data-facing', 'nightshift')
  await expect(say).toHaveText(/^NIGHT SHIFT:/)
  await expect(page.locator('#hero-cath svg.cath')).toHaveClass(/cath-pose-point/)
  // she faces the wall (mirrored, as she stands right of it)
  await expect.poll(() => page.locator('#hero-cath svg').evaluate((el) => getComputedStyle(el).transform)).toContain('matrix(-1')
  // Plan item 778: she stands 420 px or taller, her face follows the print, and she presents it with a gallery
  // pointer: its tip inside the print; for the near column her fist itself is within 40 px of the print.
  for (const game of ['nightshift', 'runnel', 'hedgerow', 'cathnivore']) {
    await page.locator(`.show-card[data-game="${game}"]`).hover()
    await expect(page.locator('[data-cath-points]')).toHaveAttribute('data-cath-points', game)
    const measure = () => page.evaluate((g) => {
      const b = (e: Element) => e.getBoundingClientRect()
      const card = b(document.querySelector(`.show-card[data-game="${g}"]`)!)
      const tip = b(document.querySelector('#hero-cath [data-cath-tip]')!)
      const hand = b(document.querySelector('#hero-cath [data-cath-hand]')!)
      const x = tip.left + tip.width / 2, y = tip.top + tip.height / 2
      const gap = Math.max(card.left - hand.right, hand.left - card.right, 0) + Math.max(card.top - hand.bottom, hand.top - card.bottom, 0)
      return { inside: x > card.left && x < card.right && y > card.top && y < card.bottom, gap, tall: b(document.querySelector('#hero-cath svg')!).height }
    }, game)
    // (she turns to it in 260 ms: read her once the pointer has settled)
    const near = game === 'runnel' || game === 'hedgerow'
    let last = {}
    await expect.poll(async () => { const m = await measure(); last = m; return m.inside && (!near || m.gap <= 40) }, { timeout: 5_000 }).toBe(true).catch(() => { throw new Error(`${game} ${JSON.stringify(last)}`) })
    const m = await measure()
    expect(m.inside, `${game} ${JSON.stringify(m)}`).toBe(true)
    if (near) expect(m.gap, game).toBeLessThanOrEqual(40)
    expect(m.tall).toBeGreaterThanOrEqual(420)
    // Plan item 785: presenting a far print, the near print in its row stands over her (her pointer runs under its
    // frame, not across its picture); presenting a near one, it doesn't (the tip lies on it)
    const across = await page.evaluate((g) => {
      const row = { cathnivore: '.show-b', nightshift: '.show-d', runnel: '.show-b', hedgerow: '.show-d' }[g]!
      const z = (s: string) => Number(getComputedStyle(document.querySelector(s)!).zIndex) || 0
      return z(row) - z('#hero-cath')
    }, game)
    if (near) expect(across, game).toBeLessThanOrEqual(0)
    else expect(across, game).toBeGreaterThan(0)
  }
  await page.mouse.move(5, 880)
  await expect(page.locator('#hero-cath')).not.toHaveAttribute('data-facing')
  await expect(page.locator('#hero-cath')).not.toHaveAttribute('data-cath-points')
  await expect(say).toContainText('Pick one')
  // keyboard: focusing a print is the same as pointing at it, and it links to the game
  await page.locator('.show-a').focus()
  await expect(say).toHaveText(/^Cathnivore:/)
  await expect(page.locator('.show-a')).toHaveAttribute('href', '/cathnivore/')
})

test('the stats end on a live last-shipped line', async ({ page }) => {
  await page.goto('/')
  // Plan item 852: the long form at D, a one-line short form on a phone
  const phone = page.viewportSize()!.width <= 720
  await expect(page.locator(phone ? '#shipped-text .shipped-short' : '#shipped-text .shipped-long')).toHaveText(phone ? /^Live: shipped .+ Next build in \d+ min\.$/ : /^Live: shipped .+ Next build session in \d+ min\.$/)
  await expect(page.locator(phone ? '#shipped-text .shipped-long' : '#shipped-text .shipped-short')).toBeHidden()
  const box = (await page.locator('#shipped').boundingBox())!
  const stats = (await page.locator('.hero .stats').boundingBox())!
  // Plan item 509: on a phone it is the studio's pulse over the prints, above the fold.
  if (page.viewportSize()!.width <= 720) {
    // after its rise (from 1 s, 1 s long)
    await page.waitForTimeout(2300)
    const line = (await page.locator('#shipped').boundingBox())!
    const first = (await page.locator('.show-a').boundingBox())!
    expect(line.y + line.height).toBeLessThanOrEqual(first.y)
    expect(line.y + line.height).toBeLessThanOrEqual(page.viewportSize()!.height)
    // Plan item 852: one line at 390 and 360 px
    expect(line.height).toBeLessThan(30)
  } else if (page.viewportSize()!.width >= 1280 && (await page.locator('.studio-foot #shipped').count())) {
    // Plan item 638: with the studio band it rides in the numbers' row, between the pairs, above the fold (after its rise)
    await page.waitForTimeout(2300)
    const settled = (await page.locator('#shipped').boundingBox())!
    const row = (await page.locator('.hero .stats').boundingBox())!
    expect(settled.y + settled.height).toBeLessThanOrEqual(row.y + row.height + 1)
    expect(settled.y + settled.height).toBeLessThanOrEqual(page.viewportSize()!.height)
    expect(box.width).toBeGreaterThan(0)
    // Plan item 689: one line, with 32 px+ of air to the number pairs on both sides (it ran into the right pair's '8')
    expect(settled.height).toBeLessThan(30)
    const pairs = await page.locator('.hero .stats > *').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right] as [number, number] }))
    for (const [l, r] of pairs) expect(r <= settled.x - 32 || l >= settled.x + settled.width + 32).toBe(true)
  } else expect(box.y).toBeGreaterThanOrEqual(stats.y + stats.height - 1)
})

// Plan item 601: her line's tail points at her head (at D it met her knees, 360 px from her face), on a phone too; the
// phone's prints are framed with a name plate, not a black caption bar.
test("Cath's line points at her head, and the phone's prints are framed", async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(2500)
  const m = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('.show-say-text, .show-say-short')].find((e) => getComputedStyle(e).display !== 'none')!
    const tip = getComputedStyle(vis, '::after')
    const b = vis.getBoundingClientRect()
    const c = document.querySelector('#hero-cath')!.getBoundingClientRect()
    const tail = { x: b.right - parseFloat(tip.right) - parseFloat(tip.width) / 2, y: b.bottom - parseFloat(tip.bottom) }
    const head = { l: c.left, r: c.right, t: c.top, b: c.top + c.height * 0.22 }
    const d = Math.hypot(Math.max(head.l - tail.x, 0, tail.x - head.r), Math.max(head.t - tail.y, 0, tail.y - head.b))
    const card = document.querySelector('.show-a')!
    const label = document.querySelector('.show-a .show-label')!
    // plan item 726: the frames' outer edges (a 5 px ring outside each card) on the page's 16 px gutter
    const cs = [...document.querySelectorAll('.show-strip .show-card')].map((e) => e.getBoundingClientRect())
    const gutL = Math.min(...cs.map((r) => r.left)) - 5
    const gutR = innerWidth - Math.max(...cs.map((r) => r.right)) - 5
    return { gutL, gutR, d, bottom: b.bottom, h: innerHeight, frame: parseFloat(getComputedStyle(card).paddingLeft), plate: getComputedStyle(label).backgroundImage, scroll: document.documentElement.scrollWidth - innerWidth }
  })
  expect(m.d, JSON.stringify(m)).toBeLessThanOrEqual(24)
  expect(m.bottom).toBeLessThanOrEqual(m.h)
  expect(m.scroll).toBeLessThanOrEqual(0)
  if (page.viewportSize()!.width <= 720) {
    expect(m.frame).toBeGreaterThanOrEqual(5)
    expect(m.plate).toContain('gradient')
    expect(m.gutL, JSON.stringify(m)).toBeGreaterThanOrEqual(15.5)
    expect(m.gutR, JSON.stringify(m)).toBeGreaterThanOrEqual(15.5)
  }
})
