import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 154: every card in the hand is 120 px or wider with its whole name, and no two cards overlap by more
// than a fifth of the narrower one.
async function expectWholeCards(page: Page, what: string) {
  const cards = await page.locator('.table-hand [data-hand-card]').evaluateAll((els) =>
    els.map((e) => {
      const el = e as HTMLElement
      const label = el.querySelector<HTMLElement>('.action-label, .action-family-text')
      // Layout boxes (the fan's small tilt aside): where each card lies in the hand.
      return {
        name: el.textContent ?? '',
        w: el.offsetWidth,
        x: el.offsetLeft, y: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight,
        clipped: label ? label.scrollWidth > label.clientWidth + 1 : false,
      }
    }),
  )
  for (const c of cards) {
    expect(c.w, `${what}: ${c.name} width`).toBeGreaterThanOrEqual(120)
    expect(c.clipped, `${what}: ${c.name} name cut`).toBe(false)
  }
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i]!, b = cards[j]!
      const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x))
      const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y))
      if (oy < 20) continue
      expect(ox, `${what}: ${a.name} / ${b.name} overlap`).toBeLessThanOrEqual(0.2 * Math.min(a.w, b.w) + 0.5)
    }
}

// Plan item 566: no card lies over another card's keys, price, (i) or name: the point at each one's middle (and a
// name's end) hits its own card.
async function expectNothingCovered(page: Page, what: string) {
  await page.waitForTimeout(400)
  const covered = await page.evaluate(() => {
    const out: string[] = []
    for (const card of document.querySelectorAll<HTMLElement>('.table-hand [data-hand-card]')) {
      const face = card.querySelector(':scope > button:first-child')
      for (const p of card.querySelectorAll<HTMLElement>('button, .action-cost, .tooltip-trigger, .action-name')) {
        if (p === face) continue
        const range = document.createRange()
        range.selectNodeContents(p)
        const rects = p.classList.contains('action-name') ? [...range.getClientRects()] : [p.getBoundingClientRect()]
        for (const b of rects) {
          if (!b.width) continue
          const pts = p.classList.contains('action-name') ? [b.x + b.width / 2, b.right - 3] : [b.x + b.width / 2]
          for (const x of pts) {
            const hit = document.elementFromPoint(x, b.y + b.height / 2)?.closest('[data-hand-card]')
            if (hit !== card) out.push(`${card.textContent?.slice(0, 30)}: ${p.className || p.tagName} under ${hit?.textContent?.slice(0, 20)}`)
          }
        }
      }
    }
    return out
  })
  expect(covered, what).toEqual([])
}

// Plan item 149: on a big desktop the cards this turn can play are a hand at the table's bottom edge: one card per
// playable action (the same cards the Actions list leads with at other sizes), each 110 px or taller, none meeting a
// region, inside the viewport, and no page scroll. What can't be played yet stays in the Actions column.
test('the actions are a hand of cards at the table edge at D', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only; the phone keeps its strip of art cards')
  test.setTimeout(90_000)
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.mouse.move(5, 5)
    const cards = page.locator('.table-hand [data-hand-card]')
    await expect(cards.first()).toBeVisible()
    // Plan item 779: the cards are dealt in (they rise from about 92 px over ~300 ms); read them once the deal settles.
    await page.waitForFunction(() => [...document.querySelectorAll('.table-hand [data-hand-card]')].every((c) => !c.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)), null, { timeout: 10_000 })
    const n = await cards.count()
    expect(n, `${width}x${height}`).toBeGreaterThanOrEqual(3)
    await expect(page.locator('.actions [data-hand-card]')).toHaveCount(0)
    // (plan item 870: at D the closed shelf's goal card names it, its eyebrow 'Saving for' or 'Cath's pick', in place of the head)
    await expect(page.locator('.actions :is(.action-head-later, .goal-feature):visible').first()).toBeVisible()
    const hexes = await Promise.all((await page.locator('.region-hex').all()).map(async (h) => (await h.locator('polygon').first().boundingBox())!))
    for (const card of await cards.all()) {
      const c = (await card.boundingBox())!
      expect(c.height, `${width}x${height}`).toBeGreaterThanOrEqual(100) // item 664: the resting tray (102 px cards)
      expect(c.x).toBeGreaterThanOrEqual(0)
      expect(c.x + c.width).toBeLessThanOrEqual(width)
      expect(c.y + c.height).toBeLessThanOrEqual(height)
      for (const h of hexes) {
        const meets = c.x < h.x + h.width && h.x < c.x + c.width && c.y < h.y + h.height && h.y < c.y + c.height
        expect(meets, `${width}x${height}: ${await card.textContent()} meets a region`).toBe(false)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height)
    await expectWholeCards(page, `${width}x${height}`)
    // Plan item 566: no card lies over another card's keys, price, (i) or name (the point at each one's middle, and
    // a name's end, hits its own card); the hand's foot 12 px or more above the window's; the board no smaller than
    // item 566 measured it (616 px across its hexes at 1440x900, 517 at 1280x800).
    await expectNothingCovered(page, `${width}x${height}`)
    const foot = await page.locator('.table-hand').evaluate((e) => e.getBoundingClientRect().bottom)
    expect(foot, `${width}x${height}: the hand's foot`).toBeLessThanOrEqual(height - 12)
    const board = await page.locator('.map-wrap .region-hex > polygon:first-of-type').evaluateAll((ps) => {
      const bs = ps.map((p) => p.getBoundingClientRect())
      return Math.max(...bs.map((b) => b.right)) - Math.min(...bs.map((b) => b.left))
    })
    expect(board, `${width}x${height}: the board's width`).toBeGreaterThanOrEqual(width >= 1440 ? 610 : 510)
    // Plan item 167: the producer frame is the active producer's player mat; their bust is their seat at the
    // table, so the rail shows no second portrait while they are seated there.
    await expect(page.locator('.producer-sheet [data-player-mat]')).toBeVisible()
    await expect(page.locator('.producer-sheet [data-player-mat] .mat-art')).toHaveCount(3)
    const seated = page.locator('.table-producer[data-active]:not([data-unseated])')
    if (await seated.count()) await expect(page.locator('.producer-sheet [data-seat-producer]')).toBeHidden()
    else await expect(page.locator('.producer-sheet [data-seat-producer]')).toBeVisible()
    // What can't be played yet lies face down beside the hand, one count for the column's 'Not yet' strips.
    const later = page.locator('.desktop-rail .hand-later')
    const strips = await page.locator('.actions .action-head-later ~ .action-item').count()
    await expect(later).toHaveAttribute('data-later', String(strips))
    const pile = (await later.boundingBox())!
    expect(pile.x + pile.width).toBeLessThanOrEqual(width)
    expect(pile.y + pile.height).toBeLessThanOrEqual(height)
    // The same cards lead the Actions list when the window is too small for the hand.
    await page.setViewportSize({ width: 1100, height: 800 })
    await expect(page.locator('.table-hand')).toHaveCount(0)
    await expect(page.locator('.actions [data-hand-card]')).toHaveCount(n)
  }
})

test('a card lifts on hover and plays from the hand', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.mouse.move(5, 5)
  const sell = page.locator('.table-hand [data-hand-card]', { has: page.getByRole('button', { name: /^Sell 1 Produce/ }) })
  await expect(sell).toBeVisible()
  const rest = (await sell.boundingBox())!
  await sell.hover()
  await expect.poll(async () => (await sell.boundingBox())!.y).toBeLessThan(rest.y - 8)
  const produce = await page.locator('.ledger-chip').first().textContent()
  await sell.getByRole('button', { name: /^Sell 1 Produce/ }).click()
  await expect.poll(() => page.locator('.ledger-chip').first().textContent()).not.toBe(produce)
})

test('a turn with more cards than a row holds spills into rows of whole cards', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
  await page.setViewportSize({ width: 1240, height: 780 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '13')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.mouse.move(5, 5)
  await expect(page.locator('.table-hand [data-hand-card]').first()).toBeVisible()
  await expect(page.locator('.table-hand')).toHaveAttribute('data-rows', '2')
  await expectWholeCards(page, '1240x780')
  const tops = (await page.locator('.table-hand [data-hand-card]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))).sort((a, b) => a - b)
  // two rows, or three when the deal is big (seed 13 deals 11 cards since the invest options grew; fan() takes up to
  // four rows rather than narrow the cards past their picture and name)
  const rowCount = tops.filter((t, i) => i > 0 && t - tops[i - 1]! > 40).length + 1
  expect(rowCount, 'rows').toBeGreaterThanOrEqual(2)
  expect(rowCount, 'rows').toBeLessThanOrEqual(3)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(780)
})

// Plan item 160: a card that still needs a region says so in words on its own line ('Pick a region', or the role's
// one region) instead of a bare '…' that read as a cut name; the line is 12 px or more.
test('no hand card ends in a bare ellipsis at D', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop hand only')
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.mouse.move(5, 5)
    await expect(page.locator('.table-hand [data-hand-card]').first()).toBeVisible()
    const faces = await page.locator('.table-hand [data-hand-card] .action-label').evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.trim()))
    for (const f of faces) expect(f, `${width}x${height}`).not.toMatch(/…$/)
    const picks = page.locator('.table-hand .action-pick')
    expect(await picks.count(), `${width}x${height}`).toBeGreaterThanOrEqual(1)
    for (const p of await picks.all()) {
      await expect(p).toBeVisible()
      expect(parseFloat(await p.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12)
    }
  }
})

// Plan item 566: a big mid-game turn deals its cards in rows; a Supply or Rebut card there shows each option's key
// whole (the rows' picture-window padding squeezed the keys' labels to nothing, red on round 4 of most deals).
test('a Supply card in rows shows its option keys whole', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?e2eAutoplay=1&e2eAutoplayUntil=4')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '1')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.mouse.move(5, 5)
  await expect
    .poll(() => page.evaluate(() => (document.querySelector('.end-screen') ? 99 : Number(document.querySelector('.map-wrap svg.map[data-round]')?.getAttribute('data-round') ?? 0))), { timeout: 90_000 })
    .toBeGreaterThanOrEqual(4)
  test.skip(await page.locator('.end-screen').isVisible(), 'the game ended early')
  // the hand is dealt after Hollowell's turn plays back
  await expect(page.locator('.table-hand [data-hand-card]').first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1500)
  const family = page.locator('.table-hand .action-family')
  test.skip((await family.count()) === 0, 'no Supply or Rebut card this turn')
  const keys = await family.first().locator('.action-family-option > button').evaluateAll((bs) =>
    bs.map((b) => {
      const label = b.querySelector<HTMLElement>('.action-label')!
      const card = b.closest('.action-family')!.getBoundingClientRect()
      const r = b.getBoundingClientRect()
      return { text: label.textContent ?? '', w: label.getBoundingClientRect().width, cut: label.scrollWidth > label.clientWidth + 1, inside: r.right <= card.right + 0.5 }
    }),
  )
  expect(keys.length).toBeGreaterThanOrEqual(1)
  for (const k of keys) {
    expect(k.w, k.text).toBeGreaterThan(20)
    expect(k.cut, k.text).toBe(false)
    expect(k.inside, k.text).toBe(true)
  }
  await expectNothingCovered(page, 'round 4')
})
