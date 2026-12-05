import { expect, test } from '@playwright/test'

// Plan item 874: winning a level walks Cath's pin along the road from the stop she cleared to the one it opens (about
// a second, her footprints pressed as she goes); under reduced motion she is simply there.
const seed = async (page: import('@playwright/test').Page, won: number) => {
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate((won) => {
    const stars: Record<string, number> = {}
    const seenBefore: Record<string, boolean> = {}
    for (let i = 1; i <= 30; i++) seenBefore[i] = true
    for (let i = 1; i <= won; i++) stars[i] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: { all: true }, bank: {} }))
    localStorage.setItem('hedgerow:fog:v1', '2')
  }, won)
  await page.reload()
  await page.waitForSelector('#screen-select .node[data-level="14"] .you')
  await page.waitForTimeout(1500)
}
const win = (page: import('@playwright/test').Page, id: number) =>
  page.evaluate((id) => (window as unknown as { hedgerow: { mapWin: (id: number) => void } }).hedgerow.mapWin(id), id)

test('a win walks her pin down the road to the stop it opens', async ({ page }) => {
  await seed(page, 13)
  const before = await page.locator('#screen-select .node .you').boundingBox()
  await win(page, 14)
  const you = page.locator('#screen-select .node[data-level="15"] .you')
  await expect(you).toHaveCount(1)
  // She sets off from where she stood: the walk's offset points back at stop 14, and her pose is mid-stride.
  const m = await you.evaluate((e) => ({ walking: e.classList.contains('walking'), dx: parseFloat(e.style.getPropertyValue('--walk-x')), dy: parseFloat(e.style.getPropertyValue('--walk-y')), pose: e.dataset.pose, prints: e.closest('.node')!.querySelectorAll('.footprint').length }))
  expect(m.walking, JSON.stringify(m)).toBe(true)
  expect(Math.hypot(m.dx, m.dy), JSON.stringify(m)).toBeGreaterThan(30)
  expect(m.pose).toBe('walk')
  expect(m.prints).toBeGreaterThanOrEqual(4)
  // Shortly after setting off she is between the two stops, then she arrives at the new one and waves.
  await page.waitForTimeout(2200)
  const after = await you.boundingBox()
  expect(before && after && Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(30)
  await expect(you).toHaveAttribute('data-pose', /wave|hip/)
})

test('under reduced motion she is at the new stop at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page, 13)
  await win(page, 14)
  const you = page.locator('#screen-select .node[data-level="15"] .you')
  await expect(you).toHaveCount(1)
  expect(await you.evaluate((e) => e.classList.contains('walking'))).toBe(false)
})
