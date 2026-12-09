import { expect, test } from '@playwright/test'

// Plan items 70 and 77: the daily sits in a valley. The tiles fill the board's frame (60% of its shorter side or more), a
// stream bed runs from the spring house to Bea's garden and fills as fields are watered, and at D Cath stands in
// the corner the board leaves empty, never on a tile. No page scroll at P.

const tileBox = () => {
  const boxes = [...document.querySelectorAll('#board .tile')].map((t) => t.getBoundingClientRect())
  return {
    w: Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left)),
    h: Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top)),
  }
}

for (const date of ['2026-11-03', '2026-11-08']) {
  test(`the board fills its valley, with the stream and Cath clear of the tiles (${date})`, async ({ page, hasTouch }) => {
    await page.clock.setFixedTime(new Date(`${date}T10:00:00Z`))
    await page.goto('/runnel/?nohelp')
    await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
    const frame = (await page.locator('.stage').boundingBox())!
    const tiles = await page.evaluate(tileBox)
    expect(Math.max(tiles.w, tiles.h) / Math.min(frame.width, frame.height)).toBeGreaterThanOrEqual(0.6)
    await expect(page.locator('.valley')).toBeVisible()
    // No blank band over 120 px between the tiles and the frame on either axis.
    const gaps = await page.evaluate(() => {
      const st = document.querySelector('.stage')!.getBoundingClientRect()
      const boxes = [...document.querySelectorAll('#board .tile')].map((t) => t.getBoundingClientRect())
      const l = Math.min(...boxes.map((b) => b.left)), r = Math.max(...boxes.map((b) => b.right))
      const t = Math.min(...boxes.map((b) => b.top)), b = Math.max(...boxes.map((b) => b.bottom))
      const bar = document.querySelector('.progress')!.getBoundingClientRect()
      return [l - st.left, st.right - r, t - st.top, Math.min(bar.top, st.bottom) - b]
    })
    for (const g of gaps) expect(g).toBeLessThanOrEqual(120)
    if (hasTouch) {
      expect(await page.evaluate(() => ((c) => { if (!c) return document.scrollingElement!.scrollHeight; c.style.display = 'none'; const h = document.scrollingElement!.scrollHeight; c.style.removeProperty('display'); return h })(document.getElementById('phone-card')) <= innerHeight + 1)).toBe(true)
      return
    }
    // The day card paints the board's sky beside the daily's name and numbers, on one line.
    await expect(page.locator('#hud-sky svg')).toBeVisible()
    const statsH = (await page.locator('.hud-stats').boundingBox())!.height
    expect(statsH).toBeLessThan(40)
    const cath = page.locator('#valley-cath')
    await expect(cath.locator('svg.cath')).toBeVisible()
    const clash = await page.evaluate(() => {
      const r = document.getElementById('valley-cath')!.getBoundingClientRect()
      return [...document.querySelectorAll('#board polygon.tile')].some((t) => {
        const b = t.getBoundingClientRect()
        return b.left < r.right - 12 && r.left + 12 < b.right && b.top < r.bottom - 12 && r.top + 12 < b.bottom
      })
    })
    expect(clash).toBe(false)
  })
}

test('the stream fills to the garden at a solve, with Cath still in the valley', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'Cath stands in the valley at D')
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
  const wet = () => page.locator('#valley-water').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--wet')) || 0)
  const before = await wet()
  expect(before).toBeLessThan(1)
  await page.goto('/runnel/?nohelp&shotsolve')
  // Today's seed packet in Bea's garden gives way to a sprout once play starts.
  await expect(page.locator('.bed-today .bed-sprout')).toBeHidden()
  // Six turns bring a hex tile back round, so the board stays one tap from solved.
  // Not the one piece ?shotsolve leaves unsolved ([data-last]): on some days' boards turning it solves the board early.
  for (let k = 0; k < 6; k++) await page.locator('.tiles > g.cell:not(.stone):not(.fixed):not([data-last])').nth(2).click()
  await expect(page.locator('.bed-today .bed-sprout')).toBeVisible()
  await page.locator('[data-last]').click()
  await expect.poll(wet).toBe(1)
  await expect(page.locator('#valley-cath svg.cath')).toBeVisible()
})

// Plan item 754: the progress bar's track paints, so its fill reads as a bar's share, not a stray blue dash under
// the board (static, the track sat under the valley's positioned footpath and only the transformed fill showed).
test('the progress track is drawn under its fill', async ({ page }) => {
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
  const bar = (await page.locator('.progress').boundingBox())!
  const want = await page.locator('.progress').evaluate((e) => {
    // (through a canvas: a color-mix() computes to color(srgb ...), not rgb())
    const x = document.createElement('canvas').getContext('2d')!
    x.fillStyle = getComputedStyle(e).backgroundColor
    x.fillRect(0, 0, 1, 1)
    return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  })
  // the unfilled right end, away from the rounded cap
  const shot = await page.screenshot({ clip: { x: bar.x + bar.width - 24, y: bar.y + 2, width: 8, height: Math.max(2, bar.height - 4) } })
  const probe = await page.context().newPage()
  const got = await probe.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    return [...x.getImageData(img.width >> 1, img.height >> 1, 1, 1).data.slice(0, 3)]
  }, shot.toString('base64'))
  await probe.close()
  for (let i = 0; i < 3; i++) expect(Math.abs(got[i]! - want[i]!), `track ${got} vs ${want}`).toBeLessThanOrEqual(16)
})

// Plan item 773: at D the watering bar is a labelled gauge on a paper tag (alone it read as a stray dark pill under the
// board, plan1129b runnel-D). Plan item 832: a phone's bar is counted too ('10/34 fields' on a small tag at its end, the
// bare bar read as an unlabelled line, plan1204a runnel-P), the tag clear of Bea's garden sign above it.
test('the watering bar is named and counted at D, counted on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/runnel/?nohelp')
  await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
  await expect(page.locator('.progress-label')).toHaveText('Fields watered')
  await expect(page.locator('.progress-count')).toHaveText(/^\d+\/\d+$/)
  const tag = (await page.locator('.progress-tag').boundingBox())!
  const bar = (await page.locator('.progress').boundingBox())!
  expect(bar.x).toBeGreaterThan(tag.x)
  expect(bar.x + bar.width).toBeLessThan(tag.x + tag.width)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.progress-label')).toBeHidden()
  const count = page.locator('.progress-count')
  await expect(count).toBeVisible()
  expect(await count.evaluate((e) => getComputedStyle(e, '::after').content)).toBe('" fields"')
  const c = (await count.boundingBox())!
  const b2 = (await page.locator('.progress').boundingBox())!
  expect(c.x).toBeGreaterThanOrEqual(b2.x + b2.width)
  expect(c.x + c.width).toBeLessThanOrEqual(390)
  expect(b2.width, 'the bar keeps a readable length').toBeGreaterThan(100)
})

// Plan item 863: at 0/34 the dry track was the groove's full brown and read as a full bar (plan1205c runnel-D); the
// empty bed is pale, so the blue fill is the only part that reads as filled, light and dark, P and D.
for (const scheme of ['light', 'dark'] as const) {
  test(`the empty watering bar reads empty (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/runnel/?nohelp')
    await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
    const [track, fill] = await page.evaluate(() => {
      const x = document.createElement('canvas').getContext('2d')!
      const rgb = (s: string) => { x.clearRect(0, 0, 1, 1); x.fillStyle = s; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)] }
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
      }
      const t = lum(rgb(getComputedStyle(document.querySelector('.progress')!).backgroundColor))
      const f = lum(rgb(getComputedStyle(document.querySelector('.progress-fill')!).backgroundColor))
      return [t, f]
    })
    // the bed and the water that fills it at least 1.6:1 apart (light: a pale bed under blue; dark: a dark bed under
    // bright water)
    const [hi, lo] = scheme === 'light' ? [track, fill] : [fill, track]
    const ratio = (hi + 0.05) / (lo + 0.05)
    expect(ratio, `track ${track} fill ${fill}`).toBeGreaterThanOrEqual(1.6)
  })
}
