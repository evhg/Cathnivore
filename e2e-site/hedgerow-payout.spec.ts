import { expect, test } from '@playwright/test'

// Plan item 46: after a 3-star win the payout is on the card: the stars, the Seed Bank chip, the rosette ribbon and
// the Next card all stand inside the dialog and above its buttons, at P, L and D, with no scrolling.
for (const [name, w, h] of [['P', 390, 844], ['L', 844, 390], ['D', 1440, 900]] as const)
  test(`a 3-star win pays out on the card at ${name}`, async ({ browser }) => {
    test.setTimeout(120_000)
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto('/hedgerow/?sandbox=1&2d&level=3')
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
    for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
      await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
      await page.waitForTimeout(300)
    }
    await page.evaluate(() => {
      ;(window as unknown as { hedgerow: { game(): { phase: string } } }).hedgerow.game().phase = 'won'
    })
    const dlg = page.locator('#dlg-result[open]')
    await expect(dlg).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(800)
    const scrolled = await dlg.evaluate((d) => d.scrollTop)
    expect(scrolled).toBe(0)
    const actions = await dlg.locator('.win-actions').boundingBox()
    const box = await dlg.boundingBox()
    for (const sel of ['#result-stars', '[data-payout="bank"]', '[data-payout="rosettes"]', '[data-payout="next"]']) {
      const b = await dlg.locator(sel).boundingBox()
      expect(b, sel).not.toBeNull()
      expect(b!.y, `${sel} top`).toBeGreaterThanOrEqual(box!.y - 1)
      // Above the buttons wherever it shares their column (at L the stars stand in the left column, beside them).
      const beside = b!.x + b!.width <= actions!.x + 1 || b!.x >= actions!.x + actions!.width - 1
      if (!beside) expect(b!.y + Math.min(b!.height, 40), `${sel} above the buttons`).toBeLessThanOrEqual(actions!.y + 1)
      expect(b!.y + Math.min(b!.height, 40), `${sel} on the card`).toBeLessThanOrEqual(box!.y + box!.height)
    }
    if (name === 'D') {
      // Plan item 613: the win is a scene on the field: the card docked right (60%+ of the width still field, unblurred)
      // and Cath full length on the field beside it, 200 px or taller.
      expect(box!.x, 'field left of the card').toBeGreaterThanOrEqual(w * 0.6)
      const blur = await dlg.evaluate((d) => getComputedStyle(d, '::backdrop').backdropFilter)
      expect(blur).toBe('none')
      const fig = await page.locator('#win-cath svg').boundingBox()
      expect(fig, 'Cath on the field').not.toBeNull()
      expect(fig!.height).toBeGreaterThanOrEqual(200)
      expect(fig!.x + fig!.width, 'beside the card').toBeLessThanOrEqual(box!.x + 60)
      expect(await dlg.locator('.payout-cath').isVisible()).toBe(false)
      // Her line is said on the field, clear of the card.
      const say = page.locator('#win-cath .win-say')
      await expect(say).toContainText('Not a scratch on the farmhouse.')
      // Plan item 613: her three stars stamp in under her line, on the field.
      await expect(say.locator('.win-stars .star.earned')).toHaveCount(3)
      const sb = await say.boundingBox()
      expect(sb!.x, 'bubble on screen').toBeGreaterThanOrEqual(0)
      expect(sb!.x + sb!.width, 'bubble off the card').toBeLessThanOrEqual(box!.x)
    }
    if (name === 'P') {
      // Plan item 613 on a phone: the card is a sheet along the foot (the field sharp above it), Cath 150 px or taller
      // standing on its edge with her line beside her, and Continue on screen without a scroll.
      expect(box!.y, 'field above the sheet').toBeGreaterThanOrEqual(h * 0.35)
      expect(await dlg.evaluate((d) => getComputedStyle(d, '::backdrop').backdropFilter)).toBe('none')
      const fig = (await page.locator('#win-cath svg').boundingBox())!
      expect(fig.height).toBeGreaterThanOrEqual(150)
      expect(fig.y, 'Cath on screen').toBeGreaterThanOrEqual(0)
      const say = (await page.locator('#win-cath .win-say').boundingBox())!
      expect(say.x + say.width, 'bubble on screen').toBeLessThanOrEqual(w)
      expect(say.y + say.height, 'bubble off the sheet').toBeLessThanOrEqual(box!.y)
      const go = (await dlg.locator('#result-primary').boundingBox())!
      expect(go.y + go.height, 'Continue above the fold').toBeLessThanOrEqual(h)
    }
    await page.screenshot({ path: `e2e/screenshots/payout46/win-${name}.png` })
    await ctx.close()
  })

// Plan item 46: a win that takes Cath to a talent level (5: three 3-star fields saved, then level 3 won with three)
// offers the two talents on the card, and the pick is in the save.
test('a level-up talent is chosen on the card and saved', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one size is enough for the save')
  test.setTimeout(120_000)
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true }
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((t) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: { 1: 3, 2: 3, 4: 3 }, seenBefore: { 3: true }, tips: t })), tips)
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
  for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
    await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.evaluate(() => {
    ;(window as unknown as { hedgerow: { game(): { phase: string } } }).hedgerow.game().phase = 'won'
  })
  const level = page.locator('#dlg-result[open] [data-payout="level"]')
  await expect(level).toContainText('Cath reached level 5')
  const first = level.locator('.payout-talents [data-talent="0"]')
  await expect(first).toBeVisible()
  await first.click()
  await expect(level.locator('.payout-picked')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hedgerow:v1') ?? '{}').cath?.talents?.['5'])
  expect(saved).toBe(0)
  await page.waitForTimeout(2500)
  await level.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'e2e/screenshots/payout46/talent-picked-D.png' })
})

// Plan item 46: a tap on the card skips the payout's sequence; every piece is there at once and the coins are banked.
test('a tap skips the payout', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one size is enough')
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
  for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
    await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.evaluate(() => {
    ;(window as unknown as { hedgerow: { game(): { phase: string } } }).hedgerow.game().phase = 'won'
  })
  const dlg = page.locator('#dlg-result[open]')
  await expect(dlg).toBeVisible({ timeout: 15_000 })
  // Any tap on the card that isn't a button (at D the heading is Cath's bubble on the field, item 613).
  await dlg.locator('#result-eyebrow').click()
  await expect(dlg).toHaveClass(/payout-skip/)
  await expect(dlg.locator('[data-payout="next"]')).toBeVisible({ timeout: 1_000 })
  await expect(dlg.locator('[data-bank]')).toHaveText(/^\+3 ★/, { timeout: 2_000 })
})

// Plan item 931: at D the won level is a postcard on the card (its still, the postmark), its three stars stamped 250-350
// ms apart under it, each naming its reason; the buttons stay on screen. A loss shows none.
test('a won level shows its postcard and reasoned stars at D', async ({ browser }) => {
  test.setTimeout(120_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
  for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
    await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.evaluate(() => { (window as unknown as { hedgerow: { game(): { phase: string } } }).hedgerow.game().phase = 'won' })
  const card = page.locator('#dlg-result[open] .result-postcard')
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card.locator('.pc-postmark')).toHaveCount(1)
  await expect(card.locator('.rp-stamp')).toHaveCount(3)
  await expect(card.locator('.rp-stamp').first()).toContainText('The lane held')
  const delays = await card.locator('.rp-stamp.is-won').evaluateAll((es) => es.map((e) => parseFloat(getComputedStyle(e).animationDelay) * 1000))
  for (let i = 1; i < delays.length; i++) {
    expect(delays[i]! - delays[i - 1]!).toBeGreaterThanOrEqual(250)
    expect(delays[i]! - delays[i - 1]!).toBeLessThanOrEqual(350)
  }
  const actions = (await page.locator('#dlg-result .win-actions').boundingBox())!
  expect(actions.y + actions.height).toBeLessThanOrEqual(900)
  expect((await card.boundingBox())!.y + 1).toBeLessThan(actions.y)
})

// Plan item 931: a win short of three stars offers 'Replay for ★★★', which starts the level again; a 3-star win doesn't.
test('a win short of three stars offers a replay for them', async ({ browser }) => {
  test.setTimeout(120_000)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  await page.goto('/hedgerow/?sandbox=1&2d&level=3')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
  for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
    await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.evaluate(() => {
    const g = (window as unknown as { hedgerow: { game(): { phase: string; goodwill: number; maxGoodwill: number } } }).hedgerow.game()
    g.goodwill = Math.floor(g.maxGoodwill * 0.6)
    g.phase = 'won'
  })
  const again = page.locator('#dlg-result[open] #result-replay3')
  await expect(again).toBeVisible({ timeout: 15_000 })
  await expect(again).toHaveText('Replay for ★★★')
  const box = (await again.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(844)
  expect(box.height).toBeGreaterThanOrEqual(40)
  await again.click()
  await expect(page.locator('#dlg-result[open]')).toHaveCount(0)
})

// Plan item 931: the whole won moment lands within 1.2 s of the card opening: the field bubble's and the postcard's
// stars, the tally's count-up, the payout pieces and Cath's line (every finite animation on the card and beside it).
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]] as const)
  test(`the won moment lands within 1.2 s at ${name}`, async ({ browser }) => {
    test.setTimeout(120_000)
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await ctx.newPage()
    await page.goto('/hedgerow/?sandbox=1&2d&level=3')
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
    for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
      await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
      await page.waitForTimeout(300)
    }
    await page.evaluate(() => { (window as unknown as { hedgerow: { game(): { phase: string } } }).hedgerow.game().phase = 'won' })
    await expect(page.locator('#dlg-result[open]')).toBeVisible({ timeout: 15_000 })
    const ends = await page.evaluate(() =>
      document.getAnimations().flatMap((a) => {
        const t = a.effect?.getTiming()
        const el = (a.effect as KeyframeEffect | null)?.target as Element | null
        if (!t || t.iterations === Infinity || !el?.closest('#dlg-result, #win-cath')) return []
        return [{ what: `${el.id || el.getAttribute('class')} ${(a as CSSAnimation).animationName ?? ''}`, end: Number(t.delay ?? 0) + Number(t.duration ?? 0) }]
      }),
    )
    expect(ends.length).toBeGreaterThanOrEqual(6)
    for (const e of ends) expect(e.end, e.what).toBeLessThanOrEqual(1_200)
    // and the count-up is done by then
    await page.waitForTimeout(1_300)
    await expect(page.locator('#result-tally .tally-num').last()).toHaveText(/^[1-9]/)
    await ctx.close()
  })
