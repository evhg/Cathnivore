import { expect, test } from '@playwright/test'

// Plan item 799: at D the rail reads as one desk. (Plan item 870: the blank ledger is written on the rail itself, no page.) At round 1 nothing in it is a flat dark block over 120x120 px (the
// ledger was a dark chalk slate), the ledger is a paper page whose text is >= 4.5:1 on it, the blank page shows Bea's
// sketch and its caption, the shelf's key is crates with its count, and the rail's headings use at most two styles.
for (const width of [1440, 1280]) {
  test(`the rail is a paper desk at round 1 (${width}x900)`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'phone', 'desktop rail only')
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.mouse.move(2, 2)
    await expect(page.locator('.actions-sheet .round-ledger .receipt[data-kind="opening"]')).toBeVisible()
    await expect(page.locator('.actions-sheet .ledger-sketch')).toBeVisible()
    await expect(page.locator('.actions-sheet .shelf-fold .fold-crates')).toBeVisible()
    const r = await page.evaluate(() => {
      // rgb(r g b / a), or color(srgb r g b / a) in 0-1 (what a color-mix computes to)
      const rgb = (c: string) => {
        const n = (c.replace(/^color\(srgb/, '').match(/[\d.]+/g) ?? []).slice(0, 4).map(Number)
        return c.startsWith('color(') ? [...n.slice(0, 3).map((v) => v * 255), n[3] ?? 1] : n
      }
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
      }
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      // dark blocks: any element in the rail with an opaque dark background over 120x120
      const rail = document.querySelector('.desktop-col-left')!
      const dark: string[] = []
      for (const el of rail.querySelectorAll<HTMLElement>('*')) {
        const box = el.getBoundingClientRect()
        if (box.width < 120 || box.height < 120) continue
        const cs = getComputedStyle(el)
        const [cr, cg, cb, a = 1] = rgb(cs.backgroundColor)
        if (a > 0.5 && lum([cr!, cg!, cb!]) < 0.2) dark.push(el.className)
      }
      const roll = document.querySelector('.actions-sheet .round-ledger-roll')!
      // Plan item 870: the blank ledger has no page of its own (no box): its lines are written on the rail's paper, the
      // nearest opaque background behind them
      const rollCs = getComputedStyle(roll)
      const boxed = rollCs.backgroundImage !== 'none' || (rgb(rollCs.backgroundColor)[3] ?? 1) > 0.05 || rollCs.boxShadow !== 'none'
      let under: Element | null = roll
      while (under && (rgb(getComputedStyle(under).backgroundColor)[3] ?? 1) < 0.5) under = under.parentElement
      const page = lum(rgb(getComputedStyle(under ?? document.body).backgroundColor))
      const texts = [...roll.querySelectorAll<HTMLElement>('.receipt-why, .receipt-amount')].map((t) => ratio(lum(rgb(getComputedStyle(t).color)), page))
      const heads = [...rail.querySelectorAll<HTMLElement>('.pips-label, .farm-inline-title, .action-head-later, .goal-feature-eyebrow, .rail-book-tab, .partner-mat-name, .active-producer-header > strong')]
        .filter((h) => h.getBoundingClientRect().width > 0)
        .map((h) => {
          const cs = getComputedStyle(h)
          return [cs.fontFamily, cs.fontWeight, cs.letterSpacing === 'normal' ? '0' : (parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize)).toFixed(2), cs.textTransform].join('|')
        })
      return { dark, page, boxed, texts, styles: [...new Set(heads)] }
    })
    expect(r.dark).toEqual([])
    expect(r.page).toBeGreaterThan(0.6)
    expect(r.boxed, 'the blank ledger is not a box').toBe(false)
    for (const t of r.texts) expect(t).toBeGreaterThanOrEqual(4.5)
    expect(r.styles.length, r.styles.join('\n')).toBeLessThanOrEqual(2)
  })
}
