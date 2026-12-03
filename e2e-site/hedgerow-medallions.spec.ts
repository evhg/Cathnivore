import { expect, test, type Page } from '@playwright/test'

// Plan item 807: every stop is a wooden-rimmed medallion with its own vignette. Within an act no two stops share a
// landmark; the act's finale is 1.3x a stop's box and wears a ribbon; a won stop's stars are studs in its rim; a
// locked stop's weathered rim reads apart from an open one's oak in greyscale (rim luma 20+ apart).
const seed = async (page: Page, won: number) => {
  await page.goto('/hedgerow/?2d')
  await page.evaluate((won) => {
    const stars: Record<string, number> = {}
    const seenBefore: Record<string, boolean> = {}
    for (let i = 1; i <= 30; i++) seenBefore[i] = true
    for (let i = 1; i <= won; i++) stars[i] = i % 4 === 0 ? 2 : 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: { all: true }, bank: {} }))
    localStorage.setItem('hedgerow:fog:v1', '2')
  }, won)
  await page.reload()
  await page.waitForSelector('#screen-select .node[data-level="14"]')
  await page.waitForTimeout(1500)
}

// Mean luma of a 4x4 patch on the rim's left side, halfway down (clear of the studs, badges, bunting and pin).
const rimLuma = async (page: Page, level: number) => {
  const coin = page.locator(`#screen-select .node[data-level="${level}"] > .level-num`)
  await coin.scrollIntoViewIfNeeded()
  const rim = await coin.evaluate((e) => parseFloat(getComputedStyle(e).paddingLeft))
  const box = (await coin.boundingBox())!
  const png = await page.screenshot({ clip: { x: box.x + rim / 2 - 2, y: box.y + box.height / 2 - 2, width: 4, height: 4 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height).data
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!
    return s / (d.length / 4)
  }, png.toString('base64'))
}

test('each stop a wooden-rimmed medallion: distinct, finale 1.3x with a ribbon, locked rim apart in greyscale', async ({ page }) => {
  await seed(page, 13)
  const m = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#screen-select li.act[data-act="2"] button.node')].map((b) => {
      const n = b.querySelector<HTMLElement>('.level-num')!
      const r = n.getBoundingClientRect()
      return {
        id: +b.dataset.level!,
        boss: b.classList.contains('level-boss'),
        state: b.dataset.state,
        w: r.width,
        art: b.dataset.landmark,
        rim: parseFloat(getComputedStyle(n).paddingLeft),
        studs: n.querySelectorAll('.rim-stars > i').length,
        got: n.querySelectorAll('.rim-stars > i.got').length,
        stars: +b.dataset.stars!,
        ribbon: n.querySelector('.boss-ribbon')?.textContent ?? null,
      }
    }),
  )
  expect(m).toHaveLength(10)
  expect(new Set(m.map((s) => s.art)).size, JSON.stringify(m.map((s) => s.art))).toBe(10)
  const normal = Math.max(...m.filter((s) => !s.boss).map((s) => s.w))
  const boss = m.find((s) => s.boss)!
  expect(boss.w / normal, `${boss.w} vs ${normal}`).toBeGreaterThanOrEqual(1.3)
  expect(boss.ribbon).toBe('Finale')
  for (const s of m) {
    expect(s.rim, `level ${s.id}`).toBeGreaterThanOrEqual(3)
    if (s.state === 'cleared') expect([s.studs, s.got], `level ${s.id}`).toEqual([3, s.stars])
    else expect(s.studs, `level ${s.id}`).toBe(0)
  }
  const open = await rimLuma(page, 13)
  const locked = await rimLuma(page, 17)
  expect(Math.abs(open - locked), `open ${open.toFixed(0)}, locked ${locked.toFixed(0)}`).toBeGreaterThanOrEqual(20)
})
