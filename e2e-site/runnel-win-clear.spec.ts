import { expect, test } from '@playwright/test'

// Plan item 963: at D the finished board shows whole: once the win card has landed at its foot, the tiles settle up
// above it, so no tile lies under the card and Bea's garden tag shows whole.
for (const vp of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`at ${vp.width}x${vp.height} the solved board shows whole above the win card`, async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'the desktop valley')
    await page.setViewportSize(vp)
    await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, results: {} })))
    await page.goto('/runnel/?nohelp&shotsolve')
    await page.locator('[data-last]').click()
    await page.locator('#win-strip[data-onboard]').waitFor({ state: 'visible', timeout: 10_000 })
    const measure = () =>
      page.evaluate(() => {
        const meets = (a: DOMRect, b: DOMRect) => b.width > 0 && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1
        const card = document.getElementById('win-strip')!.getBoundingClientRect()
        const tiles = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
        const tag = document.querySelector('.bea-garden .farm-sign')?.getBoundingClientRect()
        return { tiles: tiles.filter((t) => meets(card, t)).length, tag: !!tag && meets(card, tag), settled: document.querySelector('.stage')!.hasAttribute('data-card-room') }
      })
    await expect.poll(measure, { timeout: 8000 }).toEqual({ tiles: 0, tag: false, settled: true })
  })
}
