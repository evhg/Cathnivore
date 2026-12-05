import { expect, test } from '@playwright/test'

// Plan item 851 (replaces item 507's 'the opening board is the focal point'): at D the producers are the Setup's
// subject. Each is a portrait card 220 px+ tall with name, trade and farm, the power and its rule always shown; no
// visible Setup text is under 14 px; the opening board stays as a preview beside the options; Start is whole on
// screen; nothing scrolls.
for (const [width, height] of [[1440, 900], [1280, 800], [1280, 720], [1100, 800]] as const) {
  test(`Setup at ${width}x${height}: the producers are the hero choice`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'the desktop table')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await expect(page.locator('.opening-preview')).toBeVisible()
    await page.mouse.move(width - 2, 2)
    await page.waitForTimeout(400)

    const cards = page.locator('.producer-card')
    await expect(cards).toHaveCount(4)
    for (const c of await cards.all()) {
      expect((await c.boundingBox())!.height, 'portrait card height').toBeGreaterThanOrEqual(220)
      // name, trade and farm, and the rule, at rest
      for (const part of ['.pc-name', '.pc-farm', '.pc-ability']) await expect(c.locator(part)).toBeVisible()
    }
    // the board is still drawn, as a preview
    const m = (await page.locator('.opening-preview .map').boundingBox())!
    expect((m.width * m.height) / (width * height), 'map share').toBeGreaterThanOrEqual(0.07)

    const s = (await page.locator('.setup-start').boundingBox())!
    expect(s.x).toBeGreaterThanOrEqual(0)
    expect(s.y).toBeGreaterThanOrEqual(0)
    expect(s.x + s.width).toBeLessThanOrEqual(width)
    expect(s.y + s.height).toBeLessThanOrEqual(height)
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight <= innerHeight + 1 && document.scrollingElement!.scrollWidth <= innerWidth + 1)).toBe(true)

    // No visible Setup text under 14 px (screen-reader-only text, clipped to a pixel, isn't on the screen).
    const small = await page.evaluate(() => {
      const out: string[] = []
      const walker = document.createTreeWalker(document.querySelector('main.setup')!, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!
        if (!n.textContent!.trim() || el.closest('svg')) continue
        const fs = parseFloat(getComputedStyle(el).fontSize)
        if (fs === 0) continue
        let shown = true
        for (let a: HTMLElement | null = el; a && a !== document.body; a = a.parentElement) {
          const r = a.getBoundingClientRect()
          const cs = getComputedStyle(a)
          if (r.width <= 1.5 || r.height <= 1.5 || cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') shown = false
        }
        const r = el.getBoundingClientRect()
        if (shown && r.bottom > 0 && r.top < innerHeight && fs < 14) out.push(`${fs}px ${el.className}: ${n.textContent!.trim().slice(0, 24)}`)
      }
      return out
    })
    expect(small).toEqual([])
  })
}
