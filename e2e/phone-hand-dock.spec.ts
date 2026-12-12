import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 405, as item 993 has it: on the phone counter (390x844) the playable cards are one held fan above the nav:
// one card lifted whole (150 px+), every other an upright mini-card (56x80 px+) with its name across it in 12 px+, no
// word turned on its side; the row swipes past the screen's edge. A tap on a mini-card lifts it without playing it. (`?e2eHandFan=1`: other specs
// see the plain row, see Game.tsx.)
async function dock(page: Page) {
  return page.evaluate(() => {
    const nav = document.querySelector<HTMLElement>('.controls')!.getBoundingClientRect()
    const row = document.querySelector<HTMLElement>('.action-tray .actions')!.getBoundingClientRect()
    return [...document.querySelectorAll<HTMLElement>('.action-tray .actions > .action-item[data-fan]')].map((c) => {
      const r = c.getBoundingClientRect()
      return {
        name: c.dataset.fan ?? '',
        lifted: c.dataset.lifted !== undefined,
        width: c.offsetWidth,
        // plan item 978: a covered card's strip, by its side, with its name (the ::before spine) on it
        side: c.dataset.side ?? '',
        spine: c.dataset.spine ?? '',
        spineContent: getComputedStyle(c, '::before').content,
        strip: (() => {
          const s = parseFloat(getComputedStyle(c.parentElement!).getPropertyValue('--fan-strip')) || 0
          const x = c.dataset.side === 'r' ? r.right - s / 2 : r.left + s / 2
          const hit = document.elementFromPoint(x, r.top + r.height / 2)
          return hit && c.contains(hit) ? s : 0
        })(),
        title: (() => {
          const l = c.querySelector('.action-label')
          if (!l) return false
          const lr = l.getBoundingClientRect()
          const hit = document.elementFromPoint(Math.min(lr.left + lr.width / 2, row.right - 2), lr.top + lr.height / 2)
          return !!hit && c.contains(hit) && parseFloat(getComputedStyle(l).fontSize) >= 14 && getComputedStyle(l).color !== 'rgba(0, 0, 0, 0)'
        })(),
        inRow: r.left >= 16 - 2 && r.right <= innerWidth - 16 + 2,
        height: c.offsetHeight,
        nameTurn: Math.abs(parseFloat(getComputedStyle(c).rotate) || 0),
        // (a mini-card's name is its ::before, the face's short name across the card under its art)
        nameMode: getComputedStyle(c, '::before').writingMode,
        namePx: parseFloat(getComputedStyle(c, '::before').fontSize),
        nameShown: getComputedStyle(c, '::before').display !== 'none' && getComputedStyle(c, '::before').content === JSON.stringify(c.dataset.spine ?? ''),
        bottom: r.bottom,
        navTop: nav.top,
      }
    })
  })
}

test('phone counter: the hand is a fanned dock, every card readable, a tap lifts it unplayed', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?e2eHandFan=1')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '103')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.action-tray .actions[data-fan]').waitFor()
  await page.waitForTimeout(800)
  const cards = await dock(page)
  expect(cards.length).toBeGreaterThanOrEqual(4)
  expect(cards.filter((c) => c.lifted).length).toBe(1)
  for (const c of cards) {
    expect(c.bottom, `${c.name} clear of the nav`).toBeLessThanOrEqual(c.navTop + 1)
    if (c.lifted) continue
    // Plan item 993: an upright mini-card, its name across it (not item 978's spine up a strip)
    expect(c.width, `${c.name} a mini-card 56 px+ wide`).toBeGreaterThanOrEqual(56)
    expect(c.height, `${c.name} a mini-card 80 px+ tall`).toBeGreaterThanOrEqual(80)
    expect(c.nameTurn, `${c.name} upright`).toBeLessThanOrEqual(8)
    expect(c.nameMode, `${c.name}'s name runs across`).toBe('horizontal-tb')
    expect(c.namePx, `${c.name}'s name 12 px+`).toBeGreaterThanOrEqual(12)
    expect(c.nameShown, `${c.name}'s name on its card`).toBe(true)
  }
  const top = cards.find((c) => c.lifted)!
  expect(top.width).toBeGreaterThanOrEqual(150)
  expect(top.title, 'the lifted card shows its name at 14 px+').toBe(true)

  // tap a mini-card that isn't lifted, swiped into view, on its middle
  const target = cards.findIndex((c) => !c.lifted && c.side === 'l')
  const ledger = await page.locator('.active-producer').textContent()
  const card = page.locator('.action-tray .actions > .action-item[data-fan]').nth(target)
  await card.evaluate((e) => e.scrollIntoView({ inline: 'nearest', block: 'nearest' }))
  await page.waitForTimeout(400)
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(async () => (await dock(page))[target]!.lifted, { timeout: 3000 }).toBe(true)
  await page.waitForTimeout(400)
  const after = await dock(page)
  expect(after[target]!.width).toBeGreaterThanOrEqual(150)
  expect(after.filter((c) => c.lifted).length).toBe(1)
  await expect(page.locator('.active-producer')).toHaveText(ledger ?? '')

  // Plan item 978: the fan steps by keyboard: focus lifts a card, Tab lifts the next (past the lifted card's 'i' and Sell's coins)
  const fanCard = (i: number) => page.locator('.action-tray .actions > .action-item[data-fan]').nth(i)
  await fanCard(0).locator('button').first().focus()
  await expect(fanCard(0)).toHaveAttribute('data-lifted', '')
  for (let k = 0; k < 8 && (await fanCard(1).getAttribute('data-lifted')) === null; k++) await page.keyboard.press('Tab')
  await expect(fanCard(1)).toHaveAttribute('data-lifted', '')
  await expect(page.locator('.active-producer')).toHaveText(ledger ?? '')
})
