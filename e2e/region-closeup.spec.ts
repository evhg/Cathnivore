import { test, expect } from '@playwright/test'

// Plan item 109: on a phone a tap on a region opens it up close (its hex 300 px or more, its pieces 32 px or more,
// in words), the board's names read at 12 px or more, and Close, Esc or a tap outside returns. Nothing at D.
test('a region tapped on a phone opens up close', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .map').waitFor() // the Setup's opening board is a .map too (item 513)
  const phone = testInfo.project.name === 'phone'
  // Hollowell starts with pieces somewhere; open the region holding the most.
  const target = await page.evaluate(() => {
    const hexes = [...document.querySelectorAll<SVGGElement>('.region-hex')]
    hexes.sort((a, b) => Number(b.dataset.enemyPieces) - Number(a.dataset.enemyPieces))
    return hexes[0]!.dataset.region!
  })
  const hex = page.locator(`.region-hex[data-region="${target}"]`)
  if (!phone) {
    await expect(hex.locator('.region-inspect')).toHaveCount(0)
    return
  }
  // The board's region names: 12 px or more on screen.
  const sizes = await page.locator('.map .region-name').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
  for (const h of sizes) expect(h).toBeGreaterThanOrEqual(12)
  const t0 = Date.now()
  await hex.locator('polygon').first().click({ force: true })
  const sheet = page.locator('.region-closeup')
  await expect(sheet).toBeVisible()
  expect(Date.now() - t0).toBeLessThan(1500)
  await expect(sheet).toHaveAttribute('data-region', target)
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  expect((await sheet.locator('.region-closeup-hex').boundingBox())!.width).toBeGreaterThanOrEqual(300)
  // Plan item 925: with no actions to offer, the region fills about 85% of the width; its pieces on the hex are 32 px+.
  if ((await sheet.getAttribute('data-actions')) === null) expect((await sheet.locator('.region-closeup-hex').boundingBox())!.width).toBeGreaterThanOrEqual(0.82 * 390)
  for (const b of await sheet.locator('.region-closeup-piece').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) expect(b).toBeGreaterThanOrEqual(32)
  const pieces = sheet.locator('.region-closeup-pieces li[data-piece] svg, .region-closeup-pieces li[data-piece] > span:first-child')
  const n = await pieces.count()
  expect(n).toBeGreaterThan(0)
  for (let i = 0; i < n; i++) expect((await pieces.nth(i).boundingBox())!.width).toBeGreaterThanOrEqual(32)
  // The region is outlined on the board while its sheet is up.
  await expect(hex).toHaveClass(/inspected/)
  await page.screenshot({ path: `e2e/screenshots/region-closeup-${testInfo.project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  // Keyboard: the region is a button.
  await hex.locator('.region-inspect').focus()
  await page.keyboard.press('Enter')
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(sheet).toBeHidden()
})

// Plan item 109: an action that can target the region is offered in its sheet and goes to its confirm step.
test('the close-up offers this turn\'s actions on the region', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout only')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .map').waitFor()
  // Try regions until one offers an action this turn (the opening turn can open a stall somewhere).
  const ids = await page.locator('.region-hex').evaluateAll((els) => els.map((e) => (e as SVGGElement).dataset.region!))
  for (const id of ids) {
    await page.locator(`.region-hex[data-region="${id}"] .region-inspect`).focus()
    await page.keyboard.press('Enter')
    const sheet = page.locator('.region-closeup')
    await expect(sheet).toBeVisible()
    const act = sheet.locator('.region-closeup-action')
    if ((await act.count()) > 0) {
      await act.first().click()
      await expect(sheet).toBeHidden()
      await expect(page.locator(`.region-hex[data-region="${id}"]`)).toHaveClass(/glow/)
      return
    }
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
  }
  throw new Error('no region offered an action on the first turn')
})

// Plan item 925: the focus view: over a dimmed board, ending where the hand's cards begin (so they stay in reach), with
// the region's Squeeze reading; labels 13 px or more; it opens in 250 ms or less and closes on Escape or a tap on the hand.
test('the phone focus view keeps the hand in reach and reads the Squeeze', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout only')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .map .tile-edges').waitFor()
  await page.locator('.region-hex[data-region="kingsmarket"] polygon').first().click({ force: true })
  const sheet = page.locator('.region-closeup')
  await expect(sheet).toBeVisible()
  const anim = await sheet.evaluate((el) => el.getAnimations().map((a) => Number((a.effect as KeyframeEffect).getTiming().duration)))
  for (const d of anim) expect(d).toBeLessThanOrEqual(250)
  // the Squeeze reading: both sides' counts as the rules count them (Damage = Outlets + 2 x Buyouts, Defence = Stalls)
  const sq = sheet.locator('.region-closeup-squeeze')
  await expect(sq).toBeVisible()
  const counts = await sq.locator('.sq-n').allTextContents()
  const pieces = await sheet.locator('.region-closeup-pieces li').evaluateAll((els) => els.map((e) => [(e as HTMLElement).dataset.piece, Number(e.querySelector('b')?.textContent)] as const))
  const n = (k: string) => pieces.filter(([p]) => p === k).reduce((a, [, v]) => a + v, 0)
  expect(Number(counts[0])).toBe(n('outlet') + 2 * n('buyout'))
  expect(Number(counts[1])).toBe(n('stall'))
  // labels 13 px or more
  const small = await sheet.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>('p, span, b, li, h2, h3, button')]
      .filter((e) => e.closest('.sr-only') === null && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()))
      .map((e) => [e.textContent!.trim().slice(0, 20), parseFloat(getComputedStyle(e).fontSize)] as const)
      .filter(([, px]) => px < 13),
  )
  expect(small).toEqual([])
  // the hand's cards are not under it, and a tap on one closes it
  const cards = await page.locator('.game .actions-well .actions').boundingBox()
  const overlay = await page.locator('.region-closeup-overlay').boundingBox()
  expect(overlay!.y + overlay!.height).toBeLessThanOrEqual(cards!.y + 1)
  await page.mouse.click(cards!.x + cards!.width / 2, cards!.y + 20)
  await expect(sheet).toBeHidden()
  await page.screenshot({ path: `e2e/screenshots/region-focus-hand-${testInfo.project.name}.png` })
})

test('under reduced motion the focus view fades in within 150 ms', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout only')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .map .tile-edges').waitFor()
  await page.locator('.region-hex[data-region="kingsmarket"] polygon').first().click({ force: true })
  const sheet = page.locator('.region-closeup')
  await expect(sheet).toBeVisible()
  const anim = await sheet.evaluate((el) => getComputedStyle(el).animationName + ' ' + getComputedStyle(el).animationDuration)
  expect(anim).toBe('closeup-fade 0.15s')
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
})
