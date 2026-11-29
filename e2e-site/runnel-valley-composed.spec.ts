import { expect, test } from '@playwright/test'

// Plan item 764: at D the valley round the board is one composed landscape. No sky band breaks the top-down view
// (the far edge is a wood seen from above), the spring house is a building (160 px+ wide) with the stream leaving its
// culvert, and every 200 x 200 window of the valley outside the board holds drawn things (trees, keeps, folk, the
// garden or the house), not a field's stripes alone.
test('the desktop valley is a composed landscape round the board', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1100, 'the desktop valley')
  await page.goto('/runnel/?nohelp&sky=noon,clear')
  await page.waitForSelector('#board polygon.tile')
  await page.waitForTimeout(1200)
  const r = await page.evaluate(() => {
    const polys = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')].map((t) => {
      const m = t.getScreenCTM()!
      return [...t.points].map((q) => new DOMPoint(q.x, q.y).matrixTransform(m))
    })
    const onTile = (x: number, y: number) =>
      polys.some((P) => {
        let s = false
        for (let a = 0, z = P.length - 1; a < P.length; z = a++)
          if (P[a]!.y > y !== P[z]!.y > y && x < ((P[z]!.x - P[a]!.x) * (y - P[a]!.y)) / (P[z]!.y - P[a]!.y) + P[a]!.x) s = !s
        return s
      })
    const things = [
      ...document.querySelectorAll(
        '.valley :is(.vl-tree, .vl-crown, .vl-keeps > :not(.vl-footpath), .vl-puddle), .spring-house, .bea-garden, .valley-folk-one:not([hidden]), .valley-feature:not([hidden])',
      ),
    ]
      .map((e) => e.getBoundingClientRect())
      .filter((b) => b.width > 0)
      .map((b) => [b.left + b.width / 2, b.top + b.height / 2] as const)
      .filter(([x, y]) => !onTile(x, y))
    const v = document.querySelector('svg.valley')!.getBoundingClientRect()
    const bare: string[] = []
    let windows = 0
    for (let y = v.top + 14; y + 200 <= v.bottom - 14; y += 50)
      for (let x = v.left + 14; x + 200 <= v.right - 14; x += 50) {
        let on = 0, n = 0
        for (let yy = y; yy < y + 200; yy += 10) for (let xx = x; xx < x + 200; xx += 10) { n++; if (onTile(xx, yy)) on++ }
        if (on / n >= 0.1) continue
        windows++
        const k = things.filter(([tx, ty]) => tx >= x && tx < x + 200 && ty >= y && ty < y + 200).length
        if (k < 3) bare.push(`${Math.round(x)},${Math.round(y)}: ${k}`)
      }
    const house = document.querySelector('.spring-house')!.getBoundingClientRect()
    return { windows, bare, house: Math.round(house.width), sky: document.querySelectorAll('.valley .vl-sky, .valley .vl-hill').length, woods: document.querySelectorAll('.valley .vl-woods .vl-crown').length }
  })
  expect(r.windows).toBeGreaterThan(0)
  expect(r.bare).toEqual([])
  expect(r.house).toBeGreaterThanOrEqual(160)
  expect(r.sky).toBe(0)
  expect(r.woods).toBeGreaterThan(20)
})
