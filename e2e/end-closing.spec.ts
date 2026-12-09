import { expect, test, type Page } from '@playwright/test'

// Plan item 929: the market's closing night. `?e2eAutoplay=1&e2eAutoplayUntil=4&e2eEnd=win|loss` plays a Quick Game to
// round 4 (early enough that no seed has ended it yet) and closes the market with the given result, so both endings are checked without playing to one.
async function closeMarket(page: Page, end: 'win' | 'loss') {
  await page.goto(`/?e2eAutoplay=1&e2eAutoplayUntil=4&e2eEnd=${end}`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.end-screen').waitFor({ timeout: 60_000 })
}

// The latest a finite animation on the end screen finishes, in ms from its start (infinite loops, the halo's
// slow spin and Cath's idle, are left out).
function payoffEnd(page: Page) {
  return page.evaluate(() => {
    let end = 0
    let who = ''
    for (const a of document.getAnimations()) {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null
      if (!t?.closest('.end-screen')) continue
      const c = a.effect!.getComputedTiming()
      if (c.iterations === Infinity || typeof c.endTime !== 'number') continue
      if (c.endTime > end) {
        end = c.endTime
        who = `${(a as CSSAnimation).animationName ?? ''} on ${t.getAttribute('class') ?? t.tagName}`
      }
    }
    return { end, who }
  })
}

function lum(rgb: number[]) {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: number[], b: number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

for (const end of ['win', 'loss'] as const) {
  test(`the closing night stages a ${end} at the stall`, async ({ page }) => {
    test.setTimeout(120_000)
    await closeMarket(page, end)
    const screen = page.locator('.end-screen')
    await expect(screen).toHaveClass(end === 'win' ? /is-win/ : /is-loss/)

    // The payoff (tally, freed regions, the sign) lands in 900-1400 ms.
    const { end: lastMs, who } = await payoffEnd(page)
    expect(lastMs, `the last finite animation (${who})`).toBeGreaterThanOrEqual(900)
    expect(lastMs, `the last finite animation (${who})`).toBeLessThanOrEqual(1400)

    // The primary action has focus straight away, so Enter (or the first Tab back) reaches it.
    await page.waitForTimeout(1000)
    expect(await page.evaluate(() => document.activeElement?.classList.contains('primary') && !!document.activeElement.closest('.end-actions'))).toBe(true)
    await page.waitForTimeout(600) // the payoff settled

    // The slate tallies each round played, a chalked row 80 ms after the last.
    const rows = page.locator('.end-tally [data-tally-row]')
    const n = await rows.count()
    expect(n).toBeGreaterThan(0)
    if (n > 1) {
      const delays = await rows.evaluateAll((els) => els.slice(0, 2).map((e) => parseFloat(getComputedStyle(e).animationDelay)))
      expect(Math.round(((delays[1] ?? 0) - (delays[0] ?? 0)) * 1000)).toBe(80)
    }

    // The stall: bunting and SOLD over Hollowell's badge on a win; on a loss Hollowell's side of the shop sign shows.
    if (end === 'win') {
      await expect(page.locator('[data-end-bunting]')).toBeVisible()
      const sold = (await page.locator('[data-end-sold]').boundingBox())!
      const rival = (await page.locator('.end-rival').boundingBox())!
      const overlapX = Math.min(sold.x + sold.width, rival.x + rival.width) - Math.max(sold.x, rival.x)
      const overlapY = Math.min(sold.y + sold.height, rival.y + rival.height) - Math.max(sold.y, rival.y)
      expect(overlapX > 0 && overlapY > 0, 'SOLD over his badge').toBe(true)
      await expect(page.locator('[data-end-shop-sign]')).toHaveCount(0)
    } else {
      const sign = page.locator('[data-end-shop-sign]')
      await expect(sign).toBeVisible()
      expect(await sign.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m11)).toBeLessThan(-0.9) // turned to Closed
      await expect(page.locator('[data-end-sold]')).toHaveCount(0)
      await expect(page.locator('.end-screen-cath svg')).toHaveAttribute('class', /worried/)
    }

    // The regions you freed light up on the final board.
    const freed = Number(await page.locator('[data-end-score] dd').first().textContent())
    await expect(page.locator('.end-screen-map .liberate-bloom')).toHaveCount(freed)

    // The score is one line.
    const score = (await page.locator('[data-end-score]').boundingBox())!
    expect(score.height, 'one line of score').toBeLessThanOrEqual(32)

    // Cath carries the scene: 40% of its height at P, 300 px+ at D.
    const vw = page.viewportSize()!.width
    const cath = (await page.locator('.end-screen-cath svg').boundingBox())!
    const hero = (await page.locator('.end-screen-hero').boundingBox())!
    expect(cath.height / hero.height).toBeGreaterThanOrEqual(0.4)
    if (vw >= 1200) expect(cath.height).toBeGreaterThanOrEqual(300)

    // The slate's chalk reads 4.5:1 on its board.
    const tally = page.locator('.end-tally')
    await tally.scrollIntoViewIfNeeded()
    const box = (await tally.boundingBox())!
    const png = await page.screenshot({ clip: { x: box.x + 8, y: box.y + box.height - 9, width: 4, height: 2 } })
    const bg = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      return [...g.getImageData(1, 0, 1, 1).data.slice(0, 3)]
    }, png.toString('base64'))
    const inks = await page.locator('.end-tally em, .end-tally-round, .end-tally-key').evaluateAll((els) =>
      [...new Set(els.map((e) => getComputedStyle(e).color))].map((c) => {
        const v = c.match(/[\d.]+/g)!.slice(0, 3).map(Number)
        return c.startsWith('color(') ? v.map((x) => x * 255) : v // color-mix() computes to color(srgb 0-1)
      }),
    )
    for (const ink of inks) expect(ratio(ink, bg), `chalk ${ink} on ${bg}`).toBeGreaterThanOrEqual(4.5)
  })
}

test('reduced motion: the closing night only fades', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const end of ['win', 'loss'] as const) {
    await closeMarket(page, end)
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('.end-tally-row, .end-bunting-flag, [data-end-sold], [data-end-shop-sign]')].map((e) => getComputedStyle(e).animationName),
    )
    expect(names.length).toBeGreaterThan(0)
    for (const n of names) expect(n).toBe('end-fade')
  }
})
