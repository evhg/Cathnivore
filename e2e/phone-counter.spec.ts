import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Plan item 368 slice 1: on an upright phone Cath's line and the farm's goods are one wooden counter under the board:
// the dock and the goods meet with no gap, her line is chalk on a slate (no bubble border or tail), and the goods'
// figures pass AA on the wood in both themes.
for (const scheme of ['light', 'dark'] as const) {
  test(`Cath's line and the goods are one counter (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone')
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game .cath-dock').waitFor()
    const m = await page.evaluate(() => {
      const dock = document.querySelector<HTMLElement>('.cath-dock')!
      // Plan item 940: a tall phone stands the goods on the counter's middle; a shorter one keeps their row under it
      const tableFirst = dock.hasAttribute('data-table-first')
      const goods = document.querySelector<HTMLElement>('.cath-dock .active-producer, .action-tray .active-producer')!
      const line = document.querySelector<HTMLElement>('.cath-dock-line')!
      const map = document.querySelector<HTMLElement>('.map-wrap')!.getBoundingClientRect()
      const cs = getComputedStyle(line)
      return {
        // Plan item 519: the counter is the board frame's near edge, the goods' row just under the frame
        inFrame: dock.getBoundingClientRect().bottom <= map.bottom + 1 && dock.getBoundingClientRect().top >= map.top,
        tableFirst,
        gap: tableFirst ? 0 : goods.getBoundingClientRect().top - map.bottom,
        goodsInDock: !tableFirst || (goods.getBoundingClientRect().top >= dock.getBoundingClientRect().top - 1 && goods.getBoundingClientRect().bottom <= dock.getBoundingClientRect().bottom + 1),
        lineBorder: cs.borderTopWidth,
        tail: getComputedStyle(line, '::after').display,
        lineSize: parseFloat(cs.fontSize),
        wood: getComputedStyle(dock).backgroundImage.includes('gradient') && (tableFirst || getComputedStyle(goods).backgroundImage.includes('gradient')),
        goodsBorder: getComputedStyle(goods).borderTopWidth,
        mapH: map.height,
      }
    })
    expect(m.inFrame).toBe(true)
    expect(m.gap).toBeLessThanOrEqual(10)
    expect(m.goodsInDock).toBe(true)
    expect(m.lineBorder).toBe('0px')
    // a tall phone's line is a paper bubble with a tail to her (plan item 940), a shorter one's chalk on the slate
    expect(m.tail).toBe(m.tableFirst ? 'block' : 'none')
    expect(m.lineSize).toBeGreaterThanOrEqual(13)
    expect(m.wood).toBe(true)
    expect(m.goodsBorder).toBe('0px')
    expect(m.mapH).toBeGreaterThanOrEqual(350) // item 443: the frame hugs the board (was 415, letterboxed)
    const axe = await new AxeBuilder({ page }).include('.cath-dock').include('.active-producer').withRules(['color-contrast']).analyze()
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([])
  })
}

// Plan item 368 slice 2: the hand on the counter holds three whole cards (their names unclipped) without a swipe, the
// count of cards to the right hangs from the counter's lip clear of every card, and the not-yet deck is "Saving for".
// Run with the held fan allowed (`?e2eHandFan=1`), as a player sees it: the counter turns the fan off.
for (const scheme of ['light', 'dark'] as const) {
  test(`the counter's hand shows three whole cards and its count off them (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone')
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/?e2eHandFan=1')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game .cath-dock').waitFor()
    await page.waitForTimeout(600)
    const read = () => page.evaluate(() => {
      const row = document.querySelector<HTMLElement>('.action-tray .actions')!
      const rr = row.getBoundingClientRect()
      const well = document.querySelector<HTMLElement>('.action-tray .actions-well')!
      const wr = well.getBoundingClientRect()
      const pill = getComputedStyle(well, '::before')
      const pillBox = pill.content === 'none' ? null : {
        top: wr.top + parseFloat(pill.top), bottom: wr.top + parseFloat(pill.top) + parseFloat(pill.height),
        right: wr.right - parseFloat(pill.right), left: wr.right - parseFloat(pill.right) - parseFloat(pill.width),
      }
      const cards = [...row.querySelectorAll<HTMLElement>(':scope > .action-item')]
      const whole = cards.filter((c) => {
        const label = c.querySelector('.action-label')!.getBoundingClientRect()
        return c.matches('[data-hand-card]') && label.width > 0 && label.left >= rr.left - 1 && label.right <= rr.right + 1
      }).length
      const meets = pillBox ? cards.filter((c) => {
        const r = c.getBoundingClientRect()
        return r.right > rr.left && r.left < rr.right && r.left < pillBox.right && r.right > pillBox.left && r.top < pillBox.bottom && r.bottom > pillBox.top
      }).length : 0
      return {
        whole, meets, pill: pill.content,
        peeks: row.querySelectorAll('[data-peek]').length,
        later: document.querySelector('.action-tray .action-head-later')?.textContent ?? '',
        mapH: document.querySelector<HTMLElement>('.map-wrap')!.getBoundingClientRect().height,
        small: cards.filter((c) => c.getBoundingClientRect().height < 44).length,
      }
    })
    await page.locator('.action-tray .actions').evaluate((el) => el.scrollTo({ left: 0 }))
    await page.waitForTimeout(300)
    const m = await read()
    expect(m.peeks).toBe(0)
    expect(m.whole).toBeGreaterThanOrEqual(3)
    expect(m.pill).toContain('more')
    expect(m.meets).toBe(0)
    expect(m.later).toBe('Saving for')
    expect(m.mapH).toBeGreaterThanOrEqual(350) // item 443: the frame hugs the board (was 415, letterboxed)
    expect(m.small).toBe(0)
  })
}

// Plan item 368 slice 3: a 375x667 phone (and any upright phone 640 px tall or more) gets the counter too: Cath's line
// and the goods under the board, three whole card names in the hand, and the whole board 260 px+ tall above them.
test('a 375x667 phone has the counter, three whole cards and the board above it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone')
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/?e2eHandFan=1')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .cath-dock').waitFor()
  await page.waitForTimeout(600)
  const m = await page.evaluate(() => {
    // Plan item 519: the counter is the board frame's near edge, so the board is the map above it
    const map = document.querySelector<SVGElement>('.map-wrap svg.map')!.getBoundingClientRect()
    const dock = document.querySelector<HTMLElement>('.map-wrap .cath-dock')!.getBoundingClientRect()
    const tabs = document.querySelector<HTMLElement>('.tab-bar, nav[aria-label]')?.getBoundingClientRect()
    const whole = [...document.querySelectorAll<HTMLElement>('[data-hand-card] .action-label')].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1
    }).length
    const cards = [...document.querySelectorAll<HTMLElement>('[data-hand-card]')].map((c) => c.getBoundingClientRect())
    return { mapH: map.height, mapBottom: map.bottom, dockTop: dock.top, whole, cardsBottom: Math.max(...cards.map((r) => r.bottom)), tabsTop: tabs?.top ?? innerHeight }
  })
  // the board itself (since item 519 the frame also holds the counter and the placard): 254.5 px
  expect(m.mapH).toBeGreaterThanOrEqual(254)
  expect(m.dockTop).toBeGreaterThanOrEqual(m.mapBottom - 1)
  expect(m.whole).toBeGreaterThanOrEqual(3)
  expect(m.cardsBottom).toBeLessThanOrEqual(m.tabsTop + 1)
})

// Plan item 368 slice 4: the Saving for pile names its tucked cards on their edges (a spine each), legible (AA),
// inside the 34 px strip that shows, and the face-up card keeps its full face.
for (const scheme of ['light', 'dark'] as const) {
  test(`the Saving for pile's tucked cards show their names on the spine (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone')
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game .cath-dock').waitFor()
    await page.evaluate(() => {
      const a = document.querySelector<HTMLElement>('.action-tray .actions')!
      a.style.scrollBehavior = 'auto'
      a.scrollLeft = document.querySelector<HTMLElement>('.action-head-later')!.offsetLeft - 16
    })
    await page.waitForTimeout(400)
    const spines = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.action-head-later ~ .action-item:not([data-hand-card]):not(:last-child)')].map((c) => {
        const label = c.querySelector<HTMLElement>('.action-label')!
        const r = label.getBoundingClientRect()
        const cr = c.getBoundingClientRect()
        // the strip that shows runs from this card's left to the next card's (+3 px for the pile's 2 degree tilt)
        const next = (c.nextElementSibling as HTMLElement).getBoundingClientRect()
        return { box: [r.left, r.right, cr.left, next.left], text: label.innerText.trim(), opacity: getComputedStyle(label.closest('.action-label-group')!).opacity, w: r.width, inEdge: r.left >= cr.left - 1 && r.right <= next.left + 3 }
      }),
    )
    expect(spines.length).toBeGreaterThanOrEqual(3)
    for (const s of spines) {
      expect(s.text.length).toBeGreaterThan(0)
      expect(s.opacity).toBe('1')
      expect(s.inEdge, JSON.stringify(s.box)).toBe(true)
    }
    const axe = await new AxeBuilder({ page }).include('.action-head-later ~ .action-item:not(:last-child) .action-label').withRules(['color-contrast']).analyze()
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([])
  })
}

// Plan item 383: on a phone each tally figure carries its word (Round, Trust, Land left, Rift), 12 px or more and
// whole, as item 366 gave the desktop.
test('the phone tally names each figure', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone')
  for (const size of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    await page.setViewportSize(size)
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.market-board .board-label').first().waitFor()
    const labels = await page.locator('.market-board .board-label').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect()
        const cell = e.closest('.board-cell')!.getBoundingClientRect()
        return { text: e.textContent, size: parseFloat(getComputedStyle(e).fontSize), w: r.width, whole: e.scrollWidth <= e.clientWidth + 1 && r.left >= cell.left - 1 && r.right <= cell.right + 1 }
      }),
    )
    expect(labels.map((l) => l.text)).toEqual(['Round', 'Trust', 'Land left', 'Rift'])
    for (const l of labels) {
      expect(l.size, JSON.stringify(l)).toBeGreaterThanOrEqual(12)
      expect(l.w > 10 && l.whole, JSON.stringify(l)).toBe(true)
    }
  }
})

// Plan item 383, as item 945 redrew it: Pell (half length at the clipboard's right end) clears the tally's foot and
// Bea's drawing on the table; the clipboard's words read at 13 px or more.
test("the clipboard's Pell clears the tally and the table's drawing", async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone')
  for (const size of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    await page.setViewportSize(size)
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.papers-placard-bust').waitFor()
    const m = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      // his drawn head (the hair's top) and his whole box
      const face = { top: r('.papers-placard-bust .pell-hair').top, bottom: r('.papers-placard-bust').bottom, right: r('.papers-placard-bust').right, left: r('.papers-placard-bust').left }
      const ring = 0
      const drawing = document.querySelector('.beas-drawing')?.getBoundingClientRect()
      return {
        gapTally: face.top - ring - r('.market-board').bottom,
        drawingGap: drawing ? drawing.top - (face.bottom + ring) : 99,
        overlapsX: drawing ? drawing.left < face.right + ring : false,
        plates: [...document.querySelectorAll('.papers-placard-head b, .papers-placard-chip, .papers-placard-none, .papers-placard-name')].map((e) => parseFloat(getComputedStyle(e).fontSize)),
      }
    })
    expect(m.gapTally, JSON.stringify(m)).toBeGreaterThanOrEqual(0)
    if (m.overlapsX) expect(m.drawingGap, JSON.stringify(m)).toBeGreaterThanOrEqual(0)
    for (const f of m.plates) expect(f).toBeGreaterThanOrEqual(13)
  }
})

// Plan item 769: on a tall phone the counter stages Cath (120 px+) and whoever is speaking, else whoever's turn it is,
// standing half-length (90 px+) beside her line, their faces as data attributes; Bea's drawing is on the counter, and
// nothing of the counter's cast lies over a region's hex. The board keeps its rect (371 px at 390x844 before the item).
for (const scheme of ['light', 'dark'] as const) {
  test(`the counter stages Cath and the speaker (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone')
    await page.emulateMedia({ colorScheme: scheme })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game .cath-dock[data-figure]').waitFor()
    const lead = page.locator('.counter-bench [data-lead]')
    await expect(lead).toHaveCount(1)
    await expect(lead).toHaveAttribute('data-expression', /\w+/)
    await expect(page.locator('.cath-dock')).toHaveAttribute('data-expression', /\w+/)
    const m = await page.evaluate(() => {
      const r = (e: Element) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height } }
      return {
        cath: r(document.querySelector('.cath-dock-bust')!),
        lead: r(document.querySelector('.counter-bench [data-lead] > svg')!),
        bea: r(document.querySelector('.beas-drawing')!),
        beaInDock: !!document.querySelector('.cath-dock .beas-drawing'),
        board: r(document.querySelector('.map-wrap svg.map')!),
        pell: r(document.querySelector('.papers-placard')!),
        plates: [...document.querySelectorAll('.map .region-plaque')].map(r),
        hexes: [...document.querySelectorAll('.region-hex polygon')].map(r).filter((b) => b.width > 0),
      }
    })
    type B = { x: number; y: number; width: number; height: number }
    const meets = (a: B, b: B) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    expect(m.cath.height).toBeGreaterThanOrEqual(120)
    expect(m.lead.height).toBeGreaterThanOrEqual(90)
    expect(m.beaInDock).toBe(true)
    expect(m.board.height).toBeGreaterThanOrEqual(371)
    // Hollowell's clipboard sits on the frame's top edge and ends where the board begins (item 945: Pell himself stands
    // over the board's empty top-right corner; papers-placard.spec checks he meets no label).
    expect(m.pell.y + m.pell.height).toBeLessThanOrEqual(m.board.y + 0.5)
    for (const h of m.hexes) expect(meets(m.bea, h), JSON.stringify(m.bea)).toBe(false)
    for (const p of m.plates) {
      expect(meets(m.cath, p)).toBe(false)
      expect(meets(m.lead, p)).toBe(false)
    }
  })
}
