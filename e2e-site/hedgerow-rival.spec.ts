import { expect, test, type Page } from '@playwright/test'

// Plan item 955: Hollowell's man on the 2D field. Pell stands at his lectern beside a depot (60 px+ on a phone, 90+ at
// D), off the depots and their boards; he holds up his watch while the player builds, and at the round call raises a
// megaphone and says a line on his plate (12 px+) within a frame or two of the call.
type HG = { game(): unknown; sendWave(g: unknown, forced?: boolean): { ok: boolean } }

async function open(page: Page, level: number) {
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((l) => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < l; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, seen: {}, tips: { all: true } }))
  }, level)
  await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  await page.locator('.field-pell').waitFor({ timeout: 10_000 })
}

test('Pell stands at his lectern beside a depot, clear of the depots and their boards', async ({ page }) => {
  await open(page, 34)
  const m = await page.evaluate(() => {
    const meets = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const pell = document.querySelector('.field-pell')!.getBoundingClientRect()
    const stage = document.querySelector('.stage')!.getBoundingClientRect()
    const others = [...document.querySelectorAll('.depot > svg, .depot-board')].map((e) => e.getBoundingClientRect())
    return { h: pell.height, inside: pell.left >= stage.left && pell.right <= stage.right && pell.top >= stage.top && pell.bottom <= stage.bottom, hits: others.filter((o) => meets(pell, o)).length, phone: innerWidth < 600 }
  })
  expect(m.h).toBeGreaterThanOrEqual(m.phone ? 60 : 90)
  expect(m.inside).toBe(true)
  expect(m.hits).toBe(0)
})

test('he checks his watch in the build and takes the megaphone at the round call, with a line', async ({ page }) => {
  await open(page, 34)
  await expect(page.locator('.field-pell')).toHaveAttribute('data-pell-pose', 'watch')
  await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    hg.sendWave(hg.game())
  })
  await expect(page.locator('.field-pell')).toHaveAttribute('data-pell-pose', 'megaphone', { timeout: 1000 })
  // (read in one step as it shows: it hides again after 2.4 s)
  const said = await page.waitForFunction(() => {
    const l = document.querySelector<HTMLElement>('.field-pell-line:not([hidden])')
    return l ? { text: l.textContent ?? '', fs: parseFloat(getComputedStyle(l).fontSize) } : null
  }, null, { timeout: 1000, polling: 30 })
  const v = (await said.jsonValue())!
  expect(v.text.length).toBeGreaterThan(0)
  expect(v.fs).toBeGreaterThanOrEqual(12)
})
