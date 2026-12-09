import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 936: Sell's and Graft's cards say in words what they pay ('Sell for 1 Mark' at D, 'Graft / Earn 1 Produce,
// 1 Mark'), 13 px or larger at 4.5:1 on the card, matching the play's own rules text (its accessible name).
async function start(page: Page) {
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.mouse.move(5, 5)
}

function lum(c: string) {
  const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

for (const vp of [{ name: 'P', width: 390, height: 844 }, { name: 'D', width: 1440, height: 900 }]) {
  test(`Sell and Graft say what they pay at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await start(page)
    const hand = vp.name === 'P' ? '.action-tray' : '.table-hand'
    // (on a phone Sell's line doesn't fit beside its name or over its coins: its gain chip says it there)
    for (const kind of vp.name === 'P' ? (['graft'] as const) : (['sell', 'graft'] as const)) {
      const card = page.locator(kind === 'sell' ? `${hand} .action-sell[data-hand-card]` : `${hand} [data-hand-card]:has(> button[aria-label^="Graft:"])`).first()
      await card.scrollIntoViewIfNeeded()
      const face = card.locator('> button').first()
      const effect = face.locator('.action-effect')
      await expect(effect).toBeVisible()
      const label = (await face.getAttribute('aria-label'))!
      const words = (await effect.textContent())!.trim()
      // the line names the payout the rules text gives
      if (kind === 'sell') expect(label.endsWith(words)).toBe(true)
      else for (const [, n, what] of words.matchAll(/(\d+) (Produce|Marks?)/g)) expect(label).toContain(`+${n} ${what}`)
      const m = await effect.evaluate((el) => {
        const cs = getComputedStyle(el)
        let bg = 'rgba(0, 0, 0, 0)'
        for (let p: Element | null = el; p && /rgba\(.*, 0\)$|transparent/.test(bg); p = p.parentElement) bg = getComputedStyle(p).backgroundColor
        const r = el.getBoundingClientRect()
        const f = el.closest('button')!.getBoundingClientRect()
        return { size: parseFloat(cs.fontSize), color: cs.color, opacity: cs.opacity, bg, inside: r.left >= f.left - 0.5 && r.right <= f.right + 0.5 && r.bottom <= f.bottom + 0.5 }
      })
      expect(m.size).toBeGreaterThanOrEqual(13)
      expect(m.inside).toBe(true)
      // the colour mixes toward the paper (color-mix), so read its alpha over the card's ground
      const a = Number((m.color.match(/[\d.]+/g) ?? [])[3] ?? 1)
      const fg = lum(m.color) * a + lum(m.bg) * (1 - a)
      const [hi, lo] = [Math.max(fg, lum(m.bg)), Math.min(fg, lum(m.bg))]
      expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })
}
