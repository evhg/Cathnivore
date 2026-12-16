import { expect, test, type Page } from '@playwright/test'

// Plan item 878: on an upright phone the act's banner carries the whole act at a glance: ten pips (each 24 px or more)
// on a little lane ending in the finale, each its state (won with its stars, Cath on her stop, locked). A tap brings that
// stop whole into view above the briefing sheet and, on her act, shows it on the card. The banner grows 40 px at most
// and the phone's top bar is the oak plank, not paper. At D every stop already shows: no strip.
const seed = async (page: Page, won: number) => {
  await page.goto('/hedgerow/?2d')
  await page.evaluate((won) => {
    const stars: Record<string, number> = {}
    const seenBefore: Record<string, boolean> = {}
    for (let i = 1; i <= 40; i++) seenBefore[i] = true
    for (let i = 1; i <= won; i++) stars[i] = i % 4 === 1 ? 2 : 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: { all: true }, bank: {} }))
    localStorage.setItem('hedgerow:fog:v1', '4')
  }, won)
  await page.reload()
  await page.waitForSelector(`#screen-select .node[data-level="${won + 1}"] .you`)
  await page.waitForTimeout(800)
}

test('phone: the act at a glance, and a pip brings its stop into view', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'phone only')
  await seed(page, 33)
  const act = page.locator('#screen-select li.act', { has: page.locator('.node[data-level="34"]') })
  // (plan item 983: the map opens with her stop in its top third, the act pinned under the header as the banner's twin)
  const pin = page.locator('#screen-select > .act-strip-pin:not([hidden])')
  const strip = (await pin.count()) ? pin : act.locator('.act-strip')
  const pips = strip.locator('.strip-pip')
  await expect(pips).toHaveCount(10)
  const vw = page.viewportSize()!.width
  for (let i = 0; i < 10; i++) {
    const b = (await pips.nth(i).boundingBox())!
    expect(b.width, `pip ${i}`).toBeGreaterThanOrEqual(24)
    expect(b.height, `pip ${i}`).toBeGreaterThanOrEqual(24)
    expect(b.x >= 0 && b.x + b.width <= vw && b.y >= 0, `pip ${i} on screen`).toBe(true)
  }
  const states = await pips.evaluateAll((ps) => ps.map((p) => (p as HTMLElement).dataset.state))
  expect(states).toEqual(['won', 'won', 'won', 'next', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked'])
  await expect(pips.nth(3).locator('svg')).toHaveCount(1)
  await expect(pips.nth(9)).toHaveAttribute('data-finale', '')
  await expect(pips.nth(2).locator('.pip-stars i.got')).toHaveCount(2)
  await expect(pips.nth(0).locator('.pip-stars i.got')).toHaveCount(3)
  // The banner grows 36 px (40 at most) to hold it; the top bar is oak, not paper.
  const head = (await act.locator('.act-head').boundingBox())!
  expect(head.height).toBeLessThanOrEqual(120 + 40)
  const bar = await page.locator('#screen-select > .top').evaluate((e) => getComputedStyle(e).backgroundImage + ' ' + getComputedStyle(e).backgroundColor)
  expect(bar).toContain('gradient')
  // A tap on a stop far down the act brings it whole between the header and the briefing sheet.
  for (const id of [38, 40, 31]) {
    await strip.locator(`.strip-pip[data-stop="${id}"]`).click()
    await page.waitForTimeout(900)
    const r = await page.evaluate((id) => {
      const stop = document.querySelector(`#screen-select button.node[data-level="${id}"]`)!.closest('li')!.getBoundingClientRect()
      const top = document.querySelector('#screen-select > header')!.getBoundingClientRect().bottom
      const sheet = document.querySelector('#screen-select .level-card')!.getBoundingClientRect().top
      return { top: stop.top, bottom: stop.bottom, head: top, sheet, card: document.querySelector('#screen-select .level-card')!.textContent }
    }, id)
    expect(r.top, `stop ${id} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(r.head)
    expect(r.bottom, `stop ${id} ${JSON.stringify(r)}`).toBeLessThanOrEqual(r.sheet)
    if (id === 31) expect(r.card).toContain('The River Rises')
  }
})

test('desktop: no strip, the map shows every stop', async ({ page }) => {
  test.skip(page.viewportSize()!.width <= 600, 'desktop only')
  await seed(page, 33)
  await expect(page.locator('#screen-select .act-strip').first()).toBeHidden()
})
