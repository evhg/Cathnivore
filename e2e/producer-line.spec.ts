import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 489: the producers talk back at the table. After Cath's line settles, the producer the turn touched
// answers from their seat: at a desktop table above their head, on an upright phone over her dock line. It never
// meets a hex, the hand or her own bubble, and reads at 14 px or more.
type Box = { x: number; y: number; width: number; height: number }
const meets = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

async function liberate(page: Page) {
  await page.goto('/?e2eMoment=1')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForFunction(() => typeof (window as unknown as { cathnivoreMoment?: unknown }).cathnivoreMoment === 'function')
  // The deal's own beat (round 1's pair opener, 1.2 s after the table opens) replaces a reply staged before it: let
  // the opening speak first (on 2026-11-19's market the staged reply lost that race every time).
  await page.waitForTimeout(2500)
  await page.evaluate(() => (window as unknown as { cathnivoreMoment: (k: string, r: string) => void }).cathnivoreMoment('liberate', 'kingsmarket'))
  const line = page.locator('[data-producer-line][data-beat=liberated]')
  await expect(line).toBeVisible({ timeout: 5000 })
  // its entrance settled
  await page.waitForTimeout(500)
  return line
}

const sizes: Array<[number, number]> = [[1280, 800], [1440, 900]]
for (const [width, height] of sizes) {
  test(`a producer answers a liberation from their seat, clear of the board (${width}x${height})`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop table')
    await page.setViewportSize({ width, height })
    const line = await liberate(page)
    const box = (await line.boundingBox())!
    expect(await line.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14)
    // Plan item 780: beside Hollowell's desk wing (1440x900) the bubble is 200 px and may lie over the outer corner of
    // the hex beside it while it speaks, never over a region's name plate or Pell.
    const wingLoc = page.locator('[data-desk-wing] .rival')
    const wing = (await wingLoc.count()) ? await wingLoc.boundingBox() : null
    if (wing) {
      expect(meets(box, wing), 'Pell').toBe(false)
      for (const p of await page.locator('.map-wrap .region-plaque').all()) expect(meets(box, (await p.boundingBox())!), 'a region plate').toBe(false)
    } else
      for (const hex of await page.locator('.region-hex').all()) {
        const h = (await hex.locator('polygon').first().boundingBox())!
        expect(meets(box, h), `${await hex.getAttribute('data-region')}`).toBe(false)
      }
    for (const card of await page.locator('.action-item[data-hand-card]').all()) {
      const c = await card.boundingBox()
      if (c) expect(meets(box, c), 'a hand card').toBe(false)
    }
    const cath = await page.locator('.table-cath-line').boundingBox()
    if (cath) expect(meets(box, cath), 'her bubble').toBe(false)
    // Plan item 495: one voice at a time: her line steps back while the producer speaks, and comes back after.
    await expect(page.locator('.table-cath-line[data-hushed]')).toHaveCount(1)
    // Item 512: it steps back in ink (--ink-muted, about 5.9:1 on the bubble), not opacity, so it still reads at AA.
    expect(await page.locator('.table-cath-line').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(110, 98, 90)')
    const map = (await page.locator('.map-wrap').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(map.x)
    expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width + 1)
    // it leaves after 3.5 s
    await expect(page.locator('[data-producer-line]')).toHaveCount(0, { timeout: 5000 })
    await expect(page.locator('.table-cath-line[data-hushed]')).toHaveCount(0)
  })
}

test('on a phone the reply lies over her settled dock line, beside the busts', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'the phone counter')
  const line = await liberate(page)
  const box = (await line.boundingBox())!
  const dock = (await page.locator('.cath-dock-line').boundingBox())!
  // Plan item 940: a table-first (tall) phone hangs the reply at the bench, its tail at the speaker standing first
  // there; plan item 960: beside their bust over the counter, not over the board's foot (it lay on Oakvale's stall
  // and Shingle Bay's pier). A shorter phone lays it over her line.
  const tableFirst = (await page.locator('.cath-dock[data-table-first]').count()) > 0
  if (tableFirst) {
    await expect(line).toHaveAttribute('data-placed', 'bench')
    await expect(line).toHaveAttribute('data-tail', 'near')
    const lead = (await page.locator('.counter-bench [data-lead]').boundingBox())!
    if (page.viewportSize()!.height >= 800) {
      // Plan item 997: a tall phone's risen board leaves a band over the counter; the reply hangs there, its tail down
      // over the speaker, and the counter's goods stay in view.
      expect(box.y + box.height).toBeLessThanOrEqual(lead.y + 8)
      const tail = await line.evaluate((e) => {
        const r = e.getBoundingClientRect()
        const a = getComputedStyle(e, '::after')
        return r.right - parseFloat(a.right) - 5
      })
      expect(tail).toBeGreaterThanOrEqual(lead.x)
      expect(tail).toBeLessThanOrEqual(lead.x + lead.width)
      const goods = await page.locator('.cath-dock .active-producer').boundingBox()
      if (goods) expect(meets(box, goods), 'the goods').toBe(false)
    } else {
      expect(box.x + box.width).toBeLessThanOrEqual(lead.x - 4)
      const tail = await line.evaluate((e) => {
        const r = e.getBoundingClientRect()
        const a = getComputedStyle(e, '::after')
        return { x: r.right - parseFloat(a.right), y: r.top + parseFloat(a.top) + 7 }
      })
      expect(tail.x).toBeGreaterThanOrEqual(lead.x - 4)
      expect(tail.y).toBeGreaterThanOrEqual(lead.y)
      expect(tail.y).toBeLessThanOrEqual(lead.y + lead.height)
    }
    // clear of the hand's count plate under the counter
    const plate = await page.locator('.hand-count').boundingBox()
    if (plate) expect(meets(box, plate), 'the count plate').toBe(false)
  } else {
    expect(Math.abs(box.x - dock.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(box.y - dock.y)).toBeLessThanOrEqual(2)
  }
  expect(await line.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14)
  for (const hex of await page.locator('.region-hex').all()) {
    const h = (await hex.locator('polygon').first().boundingBox())!
    expect(meets(box, h), `${await hex.getAttribute('data-region')}`).toBe(false)
  }
  for (const card of await page.locator('.action-item[data-hand-card]').all()) {
    const c = await card.boundingBox()
    if (c) expect(meets(box, c), 'a hand card').toBe(false)
  }
  // the text fits its box
  // (on a table-first phone the tail hangs below the box and counts in its scrollHeight: measure the words instead)
  expect(await line.evaluate((e) => {
    const r = document.createRange()
    r.selectNodeContents(e)
    const words = r.getBoundingClientRect()
    const box = e.getBoundingClientRect()
    return e.scrollHeight <= e.clientHeight + 1 || (words.top >= box.top && words.bottom <= box.bottom + 1)
  })).toBe(true)
  // plan item 644: her own line is gone from under it, so the reply's pop-in never shows two lines through each other
  expect(await page.locator('.cath-dock-line').evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
})

test('under reduced motion the reply only fades in', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'one size is enough')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const line = await liberate(page)
  expect(await line.evaluate((e) => getComputedStyle(e).animationName)).toBe('producer-line-fade')
})
