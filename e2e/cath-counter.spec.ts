import { expect, test } from '@playwright/test'

// Plan item 774: at a desktop table Cath stands at her own counter (the producers have their crates): 300 px+ of her,
// the counter's foot clear of the hand, the week's event note pinned to the counter's front instead of over her
// bubble, no two of the table's notes meeting, and her bubble's tail within 60 px of the board's edge
// (at 1440 and 1280).
for (const scheme of ['light', 'dark'] as const) {
  test(`Cath stands at her own counter at D (${scheme})`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only; the phone has its own counter (item 769)')
    await page.emulateMedia({ colorScheme: scheme })
    for (const [width, height] of [[1440, 900], [1280, 800], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.getByText('Quick Game').click()
      await page.getByRole('button', { name: 'Start' }).click()
      const stage = page.locator('[data-cath-stage="counter"]')
      await expect(stage).toBeVisible()
      await page.waitForTimeout(600)
      const m = await page.evaluate(() => {
        const r = (s: string) => {
          const e = document.querySelector(s)
          if (!e) return null
          const b = e.getBoundingClientRect()
          return b.width > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null
        }
        const line = document.querySelector<HTMLElement>('.table-cath-line')!
        const lb = line.getBoundingClientRect()
        const tail = getComputedStyle(line, '::after')
        const tailX = lb.left + parseFloat(tail.left) + parseFloat(tail.width) / 2
        const hexLeft = Math.min(...[...document.querySelectorAll<SVGPolygonElement>('.map .region-hex > polygon:first-of-type')].map((p) => p.getBoundingClientRect().left))
        return {
          figure: r('.table-cath-figure')!,
          counter: r('.cath-counter')!,
          hand: r('.table-hand')!,
          notes: ['.table-cath-line', '.event-ticket', '.beas-drawing', '.seal-card'].map((s) => [s, r(s)] as const).filter((n) => n[1]),
          ticketParent: document.querySelector('.event-ticket')?.parentElement?.className ?? '',
          tailX, hexLeft,
          scroll: document.documentElement.scrollHeight,
        }
      })
      const at = `${width}x${height} ${scheme}`
      expect(m.figure.bottom - m.figure.top, at).toBeGreaterThanOrEqual(300)
      expect(m.counter.bottom, at).toBeLessThanOrEqual(m.hand.top + 1)
      // her head stands well clear of the counter (it cuts her at the waist, not the chest)
      expect(m.counter.top - m.figure.top, at).toBeGreaterThanOrEqual(200)
      expect(m.ticketParent, at).toBe('cath-counter')
      for (const [i, [a, ra]] of m.notes.entries())
        for (const [b, rb] of m.notes.slice(i + 1)) {
          const meets = ra!.left < rb!.right && rb!.left < ra!.right && ra!.top < rb!.bottom && rb!.top < ra!.bottom
          expect(meets, `${at}: ${a} meets ${b}`).toBe(false)
        }
      // At 1920 the board stands well right of her column (its hexes sized by height): the tail stays at her cheek.
      if (width < 1900) expect(Math.abs(m.hexLeft - m.tailX), at).toBeLessThanOrEqual(60)
      expect(m.scroll, at).toBeLessThanOrEqual(height)
    }
  })
}
