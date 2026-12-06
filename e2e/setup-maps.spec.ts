import { test, expect } from '@playwright/test'
import { LAYOUTS, type LayoutId } from '../src/content/layouts'

// Plan item 101: each map on the Setup is a miniature of its real board, drawn from the layout's data, and the
// desktop Setup still fits without scrolling. Plan item 502: at D the picked map is drawn large as the opening table
// (360 px+ wide at 1440x900, the game's own board), so the three picks are a column of small boards beside it: each
// tile 120 px wide or more, its miniature still every region of the map.

for (const [w, h] of [
  [1440, 900],
  [1280, 800],
] as const) {
  test(`the maps are boards you can see at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    const minis = page.locator('.layout-tile .board-mini')
    await expect(minis).toHaveCount(3)
    for (const id of Object.keys(LAYOUTS) as LayoutId[]) {
      const mini = page.locator(`.layout-tile .board-mini[data-layout="${id}"]`)
      expect(Number(await mini.getAttribute('data-regions'))).toBe(Object.keys(LAYOUTS[id].hexes).length)
      await expect(mini.locator('[data-region]')).toHaveCount(Object.keys(LAYOUTS[id].hexes).length)
      // Plan item 851: a column of rows beside the board preview (item 605's three side by side needed the width the
      // portraits now take): each miniature 48 px or more (64 at 1440x900), the tile a 44 px+ target
      const tile = (await page.locator(`.layout-tile[data-layout="${id}"]`).boundingBox())!
      expect(tile.height).toBeGreaterThanOrEqual(44)
      expect((await mini.boundingBox())!.width).toBeGreaterThanOrEqual(w === 1440 ? 62 : 46)
    }
    expect((await page.locator('[data-opening-preview]').boundingBox())!.width).toBeGreaterThanOrEqual(w === 1440 ? 360 : 300)
    // The Delta shows its river and its two bridges.
    await expect(page.locator('.board-mini[data-layout="delta"] .board-mini-river')).toHaveCount(LAYOUTS.delta.channels!.length)
    await expect(page.locator('.board-mini[data-layout="delta"] .board-mini-bridge')).toHaveCount(2)
    const scroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    expect(scroll).toBeLessThanOrEqual(0)
  })
}

// Plan item 461: on a phone the map step is one large board between two arrows (it was three 44 px boards beside
// their names); the three names under it are the radios, each one line or two, and the page never scrolls. Plan item
// 502: the large board is the opening table you'll play (the game's own board).
test('the phone map is one large board, the names under it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.locator('.setup-dot').nth(1).click()
  const board = page.locator('.setup-board-stage [data-opening-preview] .map')
  await expect(board).toHaveCount(1)
  await expect.poll(async () => (await board.boundingBox())!.width).toBeGreaterThanOrEqual(200) // item 877: it grows back from step 1's thumbnail
  // (and its height: read once, mid-growth, it was 122 with the width already past 200)
  await expect.poll(async () => (await board.boundingBox())!.height).toBeGreaterThanOrEqual(160)
  const b = (await board.boundingBox())!
  for (const tile of await page.locator('.layout-tile').all()) {
    const name = (await tile.locator('.layout-name').boundingBox())!
    const lh = await tile.locator('.layout-name').evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
    expect(name.height).toBeLessThanOrEqual(lh * 2 + 1)
    expect(name.y).toBeGreaterThanOrEqual(b.y + b.height)
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
})
