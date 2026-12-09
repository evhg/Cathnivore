import { expect, test } from '@playwright/test'

// Plan item 927: the water's reach is live: 'Fields watered' counts the board's fields (not every wet tile) and rises on
// a turn that brings a field into the water, before the solve; wet channels stand 3:1 or more on a dry ditch's bed.
type T = { runnelTest: { tapsLeft: () => number[] } }

test('the fields count rises with the water, before the solve', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  const fields = await page.locator('#board .tiles > g.cell.field').count()
  await expect(page.locator('#progress-count')).toHaveText(new RegExp(`^\\d+/${fields}$`))
  const taps = await page.evaluate(() => (window as unknown as T).runnelTest.tapsLeft())
  const cells = page.locator('#board .tiles > g.cell')
  const seen: number[] = []
  let solvedAt = -1
  for (let i = 0; i < taps.length && solvedAt < 0; i++) {
    for (let k = 0; k < taps[i]!; k++) {
      await cells.nth(i).evaluate((g) => {
        const o = { bubbles: true, button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' }
        g.dispatchEvent(new PointerEvent('pointerdown', o))
        g.dispatchEvent(new PointerEvent('pointerup', o))
      })
      seen.push(Number((await page.locator('#progress-count').textContent())!.split('/')[0]))
      if (await page.locator('body.win-pending, #win-strip:not([hidden])').count()) { solvedAt = seen.length; break }
    }
  }
  // the count rose to a field or more on some turn before the last
  expect(Math.max(...seen.slice(0, Math.max(1, seen.length - 1)))).toBeGreaterThan(0)
  // and it never ran past the fields on the board
  expect(Math.max(...seen)).toBeLessThanOrEqual(fields)
})

test('a wet channel stands 3:1 on a dry bed', async ({ page }) => {
  await page.goto('/runnel/?nohelp&practice')
  await page.waitForSelector('#board .tiles > g.cell')
  const ratio = await page.evaluate(() => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const lum = ([r = 0, g = 0, b = 0]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const water = getComputedStyle(document.querySelector('#board .cell.channel .water')!).stroke
    const bed = getComputedStyle(document.querySelector('#board .cell.channel .groove-bed')!).stroke
    const a = lum(rgb(water)), b = lum(rgb(bed))
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(3)
})
