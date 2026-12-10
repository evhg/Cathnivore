import { expect, test } from '@playwright/test'

// Plan item 952: a boss round opens on Hollowell's launch card: the stage carries `data-boss-intro` with the boss's kind,
// the card names it under its kicker with a PR line, never meets the purse or Go, and drops in straight (no spring).
type HG = { game(): { wave: number; paid: number; level: { waves: Array<Array<{ enemy: string }>> } }; sendWave(g: unknown, forced?: boolean): { ok: boolean } }

test('level 40: the Mega-Dozer arrives on its launch card', async ({ page }) => {
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate(() => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < 40; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 40: true }, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/?sandbox=1&level=40&2d')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const g = hg.game()
    const i = g.level.waves.findIndex((w) => w.some((gr) => gr.enemy === 'megadozer'))
    g.wave = i
    g.paid = i
    hg.sendWave(g, true)
  })
  await expect(page.locator('.stage[data-boss-intro="megadozer"]')).toHaveCount(1, { timeout: 2000 })
  const card = page.locator('.banner.boss-intro')
  await expect(card.locator('.call-head')).toHaveText(/Hollowell/i)
  await expect(card.locator('strong')).toHaveText('The Mega-Dozer')
  await expect(card.locator('span')).toHaveText(/^“.+”$/)
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => {
    const r = (s: string) => ((b) => [b.left, b.top, b.right, b.bottom])(document.querySelector(s)!.getBoundingClientRect())
    return { card: r('.banner.boss-intro'), purse: r('#hud-marks'), go: r('#btn-send'), timing: getComputedStyle(document.querySelector('.banner.boss-intro')!).transitionTimingFunction }
  })
  const meets = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!
  expect(meets(m.card, m.purse), JSON.stringify(m)).toBe(false)
  expect(meets(m.card, m.go), JSON.stringify(m)).toBe(false)
  expect(m.timing).not.toContain('cubic-bezier(0.3')
  await expect(page.locator('.stage[data-boss-intro]')).toHaveCount(0, { timeout: 4000 })
  // its health is the share-price ticker, within 1% of its HP, its phase turning at 66% (and 33%)
  await page.waitForFunction(() => (window as unknown as { hedgerow: { game(): { enemies: Array<{ kind: string }> } } }).hedgerow.game().enemies.some((e) => e.kind === 'megadozer'), null, { timeout: 30_000 })
  await page.evaluate(() => {
    const e = (window as unknown as { hedgerow: { game(): { enemies: Array<{ kind: string; hp: number }> } } }).hedgerow.game().enemies.find((x) => x.kind === 'megadozer')!
    e.hp *= 0.5
  })
  const ticker = page.locator('.boss-ticker')
  await expect(ticker).toBeVisible()
  await expect(ticker).toHaveAttribute('data-phase', '1', { timeout: 5000 })
  for (let i = 0; i < 4; i++) {
    const t = await page.evaluate(() => {
      const e = (window as unknown as { hedgerow: { game(): { enemies: Array<{ kind: string; hp: number; maxHp?: number }> } } }).hedgerow.game().enemies.find((x) => x.kind === 'megadozer')
      return { price: Number(document.querySelector<HTMLElement>('.boss-ticker')!.dataset.price), hp: e?.hp ?? 0 }
    })
    if (!t.hp) break
    // (the Mega-Dozer's HP is 4200 on this level; heroic or remix scaling would show as a mismatch here)
    expect(Math.abs(t.price - (100 * t.hp) / 4200), JSON.stringify(t)).toBeLessThanOrEqual(1.5)
    await page.waitForTimeout(300)
  }
  await expect(ticker.locator('.bt-name')).toContainText(/Mega-Dozer/i)
  // beaten: the ticker reads 'Trading suspended' at 0.0, seed packets fly to the purse, and both are gone in 3 s
  // (a new vehicle's field-guide page can hold the round: Escape lets it go)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const e = (window as unknown as { hedgerow: { game(): { enemies: Array<{ kind: string; hp: number }> } } }).hedgerow.game().enemies.find((x) => x.kind === 'megadozer')
    if (e) e.hp = 0
  })
  // (a boss can hold the lane in a duel with Cath, or a guide page the round: Escape until it falls, as a player taps on)
  for (let i = 0; i < 12 && !(await page.locator('.boss-ticker[data-suspended]').count()); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
  }
  await expect(page.locator('.boss-ticker[data-suspended]')).toHaveCount(1, { timeout: 5000 })
  await expect(ticker.locator('.bt-name')).toHaveText('Trading suspended')
  await expect(ticker).toHaveAttribute('data-price', '0.0')
  expect(await page.locator('.seed-packet').count()).toBeGreaterThan(0)
  await expect(ticker).toBeHidden({ timeout: 3000 })
  await expect(page.locator('.seed-packet')).toHaveCount(0, { timeout: 3000 })
})
