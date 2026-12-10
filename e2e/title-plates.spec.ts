import { expect, test } from '@playwright/test'

// Plan item 671: the phone title is one composition. Cath's face stays clear of the board, the seven regions keep
// name plates (no two touching, each inside the board), and on the day's opening the board deals its pieces in over
// 400 ms or more; reduced motion gets the opening's fade instead. Item 954: the plates say the regions' full names, as
// the game, setup and the D title do (the short 'Moor' and 'Kings' taught a first-timer wrong names): Kingsmarket's
// plate sits low in its hex, out of the middle row, and Cath's figure covers none of a plate's letters.
test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'the upright phone')
  await page.setViewportSize({ width: 390, height: 844 })
})

type Box = { x: number; y: number; width: number; height: number }
const meets = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

// Item 760: a first visit's phone board is a picture shot from the live board, so the plates and the deal are checked
// on the live board (`?liveboard`), and the picture path has a test of its own below.
test('Cath\'s face is clear of the board and all seven regions wear a readable plate', async ({ page }) => {
  await page.goto('/?liveboard')
  await page.locator('.title-cath svg').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const face = (await page.locator('.title-cath .cath-features').first().boundingBox())!
  const board = (await page.locator('.title-board .map').boundingBox())!
  expect(meets(face, board)).toBe(false)
  const signs = await page.evaluate(() =>
    [...document.querySelectorAll<SVGGElement>('.title-board .region-sign')].map((g) => {
      const name = g.querySelector<SVGTextElement>('.region-name')!
      const plate = g.querySelector('.region-plaque')!.getBoundingClientRect()
      const disc = g.querySelector('.region-status')?.getBoundingClientRect()
      return {
        text: name.textContent,
        // what's drawn over the name's ends and middle: the board's own parts, never Cath's figure
        covered: [0.04, 0.5, 0.96].some((f) => {
          const r = name.getBoundingClientRect()
          const top = document.elementFromPoint(r.x + r.width * f, r.y + r.height / 2)
          // (her svg's own box is transparent, and below 80% of its height her coat's hem fades out under a mask
          // (item 609), still hit-tested: only an opaque, drawn part of her counts)
          const svg = document.querySelector('.title-cath svg')!.getBoundingClientRect()
          const y = r.y + r.height / 2
          return !!top?.closest('.title-cath') && top.tagName.toLowerCase() !== 'svg' && y < svg.y + svg.height * 0.8
        }),
        shown: getComputedStyle(name).display !== 'none' && name.getBoundingClientRect().width > 0,
        px: parseFloat(getComputedStyle(name).fontSize) * (name.getScreenCTM()?.a ?? 1),
        plate: { x: plate.x, y: plate.y, width: plate.width, height: plate.height },
        disc: disc ? { x: disc.x, y: disc.y, width: disc.width, height: disc.height } : null,
      }
    }),
  )
  expect(signs.map((s) => s.text).sort()).toEqual(['Brindle Hills', 'Highmoor', 'Kingsmarket', 'Oakvale', 'Rivermead', 'Saltmarsh', 'Shingle Bay'])
  for (const s of signs) {
    expect(s.shown, s.text!).toBe(true)
    expect(s.covered, `${s.text} under Cath`).toBe(false)
    expect(s.px, s.text!).toBeGreaterThanOrEqual(11.95)
    // inside the board, the status disc too
    for (const b of [s.plate, s.disc].filter(Boolean) as Box[]) {
      expect(b.x, s.text!).toBeGreaterThanOrEqual(board.x - 1)
      expect(b.x + b.width, s.text!).toBeLessThanOrEqual(board.x + board.width + 1)
    }
  }
  for (let i = 0; i < signs.length; i++)
    for (let j = i + 1; j < signs.length; j++) {
      const a = signs[i]!
      const b = signs[j]!
      for (const x of [a.plate, a.disc]) for (const y of [b.plate, b.disc]) if (x && y) expect(meets(x, y), `${a.text} / ${b.text}`).toBe(false)
    }
})

test('the opening deals the board in over 400 ms or more; reduced motion fades', async ({ page }) => {
  await page.goto('/?opening&liveboard')
  await page.locator('.title-cath svg').waitFor()
  const deal = await page.evaluate(() => {
    const parts = [...document.querySelectorAll('.title-board .piece-tray, .title-board .region-sign')]
    const timings = parts.map((e) => {
      const cs = getComputedStyle(e)
      return { name: cs.animationName, end: (parseFloat(cs.animationDelay) + parseFloat(cs.animationDuration)) * 1000 }
    })
    return { names: [...new Set(timings.map((t) => t.name))].sort(), end: Math.max(...timings.map((t) => t.end)), n: parts.length }
  })
  expect(deal.n).toBeGreaterThanOrEqual(14)
  expect(deal.names).toEqual(['title-piece-deal', 'title-plate-deal'])
  expect(deal.end).toBeGreaterThanOrEqual(400)
  expect(deal.end).toBeLessThanOrEqual(1200)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?opening&liveboard')
  await page.locator('.title-cath svg').waitFor()
  const still = await page.evaluate(() => ({
    hero: getComputedStyle(document.querySelector('.title-hero')!).animationName,
    parts: [...document.querySelectorAll('.title-board .piece-tray, .title-board .region-sign')].map((e) => getComputedStyle(e).animationName),
  }))
  expect(still.hero).toBe('title-opening-fade')
  for (const n of still.parts) expect(n).toBe('none')
})

test('a first visit draws the board as its picture: in the live board\'s box, clear of her face, plates dealt in', async ({ page }) => {
  await page.goto('/?opening')
  const pic = page.locator('.title-board [data-board-pic]')
  await expect(pic).toHaveCount(1)
  await expect(page.locator('.title-board .region-hex')).toHaveCount(0)
  // the names layer drops in with the opening (moved, never unpainted)
  expect(await page.locator('.title-board-pic-names').evaluate((e) => getComputedStyle(e).animationName)).toBe('title-names-drop')
  const loaded = await page.locator('.title-board-pic-img').evaluateAll((imgs) => Promise.all((imgs as HTMLImageElement[]).map((i) => i.decode().then(() => i.naturalWidth))))
  for (const w of loaded) expect(w).toBeGreaterThan(200) // density-corrected: 557 px at 2x reads 278
  await expect(page.locator('.title-screen')).toHaveAttribute('data-opening', 'done', { timeout: 4000 }) // the cloth has settled
  const face = (await page.locator('.title-cath .cath-features').first().boundingBox())!
  const box = (await pic.boundingBox())!
  expect(meets(face, box)).toBe(false)
  // the picture and the vans' svg share one box, the box the live board takes
  const svg = (await page.locator('.title-board svg.map').boundingBox())!
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(svg[k] - box[k])).toBeLessThan(1)
  await page.goto('/?liveboard')
  const live = (await page.locator('.title-board svg.map').boundingBox())!
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(live[k] - box[k]), k).toBeLessThan(1.5)
  // anything but a fresh light save draws the live board
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('.title-board .region-hex').first()).toBeVisible()
  await expect(page.locator('[data-board-pic]')).toHaveCount(0)
})
