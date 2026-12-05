import { expect, test, type Page } from '@playwright/test'

// Plan item 788: the seed shop is a stall shelf. At D every rack (three or four to a row) draws its towers at 56 px
// or more on plank rows, no shop text under 12 px, and a packet's `data-affordable` follows the purse within a
// frame. On a phone the sideways rack's 'n/N' count rides on the More arrow's tab, in view (it sat under the powers'
// row), and counts only the packets clear of the arrow.
type HG = { hedgerow?: { game(): { marks: number } | null } }

async function open(page: Page, level: number): Promise<void> {
  await page.goto('/hedgerow/?2d&sandbox=1')
  await page.evaluate((l) => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < 60; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
  }, level)
  await page.goto(`/hedgerow/?2d&sandbox=1&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as HG).hedgerow?.game(), null, { timeout: 30_000 })
  await page.waitForTimeout(500)
}

// Plan item 798: in a narrow long rack (1280, or the 3D view's 307 px column at 1440) Seed Cannon's name takes two
// lines; its role label or 'For ...' sticker rides up with it instead of covering the first line.
test('at D a two-line name keeps its label above it, whole inside its packet', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'desktop shelf')
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, 27)
  const r = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#panel .tray.tray-long > .tray-tower')].map((t) => {
      const name = t.querySelector<HTMLElement>('.tray-name')!
      const n = name.getBoundingClientRect()
      const box = t.getBoundingClientRect()
      const label = [...t.querySelectorAll<HTMLElement>('.tray-role-word, .tray-answers')].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
      const l = label?.getBoundingClientRect()
      const lines = Math.round(n.height / parseFloat(getComputedStyle(name).lineHeight))
      return { name: name.textContent, lines, gap: l ? n.top - l.bottom : 0, clipped: name.scrollHeight > name.clientHeight + 1 || n.bottom > box.bottom + 1 }
    }),
  )
  expect(r.some((x) => x.lines >= 2), JSON.stringify(r)).toBe(true)
  for (const x of r) {
    expect(x.gap, `${x.name}: label over the name`).toBeGreaterThanOrEqual(-1)
    expect(x.clipped, `${x.name} cut`).toBe(false)
  }
})

test('at D every rack is a shelf: pictures 56 px+, no text under 12 px, affordability within a frame', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'desktop shelf')
  test.setTimeout(120_000)
  for (const [width, height, level] of [[1440, 900, 6], [1440, 900, 12], [1280, 800, 18], [1440, 900, 27]] as const) {
    await page.setViewportSize({ width, height })
    await open(page, level)
    const r = await page.evaluate(() => {
      const tray = document.querySelector<HTMLElement>('#panel .tray')!
      const pics = [...tray.querySelectorAll<HTMLElement>('.tray-tower img.tray-icon')].map((i) => {
        const b = i.getBoundingClientRect()
        return Math.min(b.width, b.height)
      })
      const small = [...tray.querySelectorAll<HTMLElement>('.tray-tower *')]
        .filter((e) => e.childElementCount === 0 && e.textContent!.trim() && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
        .map((e) => [e.textContent, parseFloat(getComputedStyle(e).fontSize)] as const)
        .filter(([, f]) => f < 12)
      return { pics, small, shelf: getComputedStyle(tray).backgroundImage.includes('gradient') }
    })
    expect(r.pics.length, `level ${level}`).toBeGreaterThanOrEqual(4)
    for (const w of r.pics) expect(w, `${width} level ${level}`).toBeGreaterThanOrEqual(56)
    expect(r.small, `${width} level ${level}`).toEqual([])
    expect(r.shelf, `level ${level}`).toBe(true)
  }
  // The purse drops below every price, then comes back: each packet's data-affordable follows within one frame.
  const flips = await page.evaluate(async () => {
    const g = (window as unknown as HG).hedgerow!.game()!
    const frame = () => new Promise((res) => requestAnimationFrame(() => res(null)))
    const count = () => document.querySelectorAll('#panel .tray-tower[data-affordable]').length
    const was = g.marks
    g.marks = 0
    await frame()
    await frame()
    const poor = count()
    g.marks = was
    await frame()
    await frame()
    return { poor, rich: count(), all: document.querySelectorAll('#panel .tray-tower').length }
  })
  expect(flips.poor).toBe(0)
  expect(flips.rich).toBe(flips.all)
})

// (plan item 876: inside the tab's width too, not reaching over the packet peeking under it)
test('on a phone the rack counts n/N on the More arrow, in view', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'phone rack')
  await open(page, 27)
  // (her docked line covers the rack for its read time; a tap on her portrait folds it)
  await page.waitForFunction(() => document.querySelector('.cath-dock')?.hasAttribute('data-folded') ?? true, null, { timeout: 10_000 })
  const read = () =>
    page.evaluate(() => {
      const count = document.querySelector<HTMLElement>('.tray-more .tray-count')!
      const more = document.querySelector<HTMLElement>('.tray-more')!.getBoundingClientRect()
      const c = count.getBoundingClientRect()
      const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)
      const hi = more.left + 4
      const clear = [...document.querySelectorAll<HTMLElement>('.tray > .tray-tower')].filter((k) => k.getBoundingClientRect().right <= hi).length
      return { text: count.textContent, onTop: !!hit && (hit === count || count.contains(hit) || hit.closest('.tray-more') !== null), inArrow: c.bottom <= more.bottom + 1 && c.top >= more.top && c.left >= more.left - 1 && c.right <= more.right + 1, clear }
    })
  const a = await read()
  expect(a.onTop).toBe(true)
  expect(a.inArrow).toBe(true)
  expect(a.text).toMatch(/^\d+\/10$/)
  expect(Number(a.text!.split('/')[0])).toBeLessThanOrEqual(a.clear + 1)
  await page.locator('.tray-more').click()
  await page.waitForTimeout(900)
  const b = await read()
  expect(Number(b.text!.split('/')[0])).toBeGreaterThan(Number(a.text!.split('/')[0]))
})
