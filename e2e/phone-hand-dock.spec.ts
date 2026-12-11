import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 405, as item 978 has it: on the phone counter (390x844) the playable cards are one held fan above the nav,
// the whole hand between 16 px gutters: one card lifted whole (150 px+), every other a strip of 26 px+ that shows its
// name up the card (its spine). A tap on a strip lifts that card without playing it. (`?e2eHandFan=1`: other specs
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
    // Plan item 978: the whole hand at a glance, no paging: every card between the gutters
    expect(c.inRow, `${c.name} between the 16 px gutters`).toBe(true)
    if (c.lifted) continue
    expect(c.spine.length, `${c.name} has a spine name`).toBeGreaterThan(2)
    expect(c.spineContent, `${c.name}'s spine draws its name`).toBe(JSON.stringify(c.spine))
    expect(c.strip, `${c.name}'s strip shows`).toBeGreaterThanOrEqual(26)
  }
  const top = cards.find((c) => c.lifted)!
  expect(top.width).toBeGreaterThanOrEqual(150)
  expect(top.title, 'the lifted card shows its name at 14 px+').toBe(true)

  // tap the strip of a card that isn't lifted
  const target = cards.findIndex((c) => !c.lifted && c.side === 'l')
  const ledger = await page.locator('.active-producer').textContent()
  const card = page.locator('.action-tray .actions > .action-item[data-fan]').nth(target)
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + 12, box.y + box.height / 2)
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
  await page.locator('.action-tray .actions').evaluate((r) => r.scrollTo({ left: 0 }))

  // Plan item 978: the whole fan needs no count plate; the not-yet pile is a face-down stub at its end, and a tap on
  // it brings the pile into view, where the plate shows to come back
  await expect(page.locator('.action-tray .actions[data-fan-whole]')).toBeAttached()
  await expect(page.getByTestId('hand-count')).toBeHidden()
  const stub = page.locator('.action-tray .actions > .action-head-later')
  const sb = (await stub.boundingBox())!
  expect(sb.x + sb.width, 'the stub inside the gutter').toBeLessThanOrEqual(390 - 14)
  await page.mouse.click(sb.x + sb.width / 2, sb.y + sb.height / 2)
  await expect.poll(() => page.locator('.action-tray .actions').evaluate((r) => r.scrollLeft), { timeout: 3000 }).toBeGreaterThan(100)
  await expect(page.getByTestId('hand-count')).toBeVisible()
  await expect(page.locator('.active-producer')).toHaveText(ledger ?? '')
})
