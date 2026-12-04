import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 779: the fan was laid out before the tight-name check changed the names' size (16 to 14 px at 1440x900),
// so its strip checks read faces the player never sees: in seed 13's nine-card hand 'Supply 1 Outlet' ran 13 px under
// Injunction. Every name's text ends short of the card laid over it. Plan item 832: seed 4's one-row hand had
// 'Buy Letterpress Flyers' 7 px under the next card (its re-deal didn't fit, so it goes to rows).
for (const seed of ['13', '4'])
test(`a big desktop hand keeps every name clear of the next card (seed ${seed})`, async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1100, 'the desktop table hand')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?e2eHandFan=1')
  await page.getByText('Quick Game').click()
  await fillSeed(page, seed)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.mouse.move(2, 2)
  await page.waitForTimeout(1200)
  const r = await page.evaluate(() => {
    const items = [...document.querySelectorAll<HTMLElement>('.table-hand .action-item')]
    const under: string[] = []
    items.forEach((it, i) => {
      const next = items[i + 1]
      const label = it.querySelector('.action-label')
      // in rows the next card may start the next row: only a card laid over this one's row counts
      if (!next || !label || next.style.getPropertyValue('--y') !== it.style.getPropertyValue('--y')) return
      let right = -Infinity
      const walk = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      while (walk.nextNode()) {
        range.selectNodeContents(walk.currentNode)
        for (const q of range.getClientRects()) if (q.width > 0) right = Math.max(right, q.right)
      }
      const nl = next.getBoundingClientRect().left
      if (right > nl + 1) under.push(`${label.textContent} ${Math.round(right - nl)} px`)
    })
    return { n: items.length, rows: document.querySelector('.table-hand')?.hasAttribute('data-rows'), under }
  })
  if (seed === '13') expect(r.n).toBe(9)
  expect(r.under).toEqual([])
})

// Plan item 787: in rows (1280x800, seed 13's nine cards) a card's name sits at its top centre, where the fan's
// leaf on Cath's pick used to sit: it covered 'Su' of 'Supply 1 Outlet'. The leaf meets no name's text.
test("Cath's leaf on a card in rows keeps off its name", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1100, 'the desktop table hand')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/?e2eHandFan=1')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '13')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.mouse.move(2, 2)
  await page.waitForTimeout(1200)
  const r = await page.evaluate(() => {
    const hand = document.querySelector<HTMLElement>('.table-hand')!
    const leaf = hand.querySelector('.action-item > .suggest-leaf')?.getBoundingClientRect()
    if (!leaf) return { rows: hand.dataset.rows, leaf: false, hits: [] as string[] }
    const hits: string[] = []
    for (const label of hand.querySelectorAll('.action-label')) {
      const walk = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      while (walk.nextNode()) {
        range.selectNodeContents(walk.currentNode)
        for (const q of range.getClientRects())
          if (q.width > 0 && q.left < leaf.right && q.right > leaf.left && q.top < leaf.bottom && q.bottom > leaf.top)
            hits.push(walk.currentNode.textContent ?? '')
      }
    }
    return { rows: hand.dataset.rows, leaf: true, hits }
  })
  expect(r.rows).toBe('2')
  expect(r.leaf).toBe(true)
  expect(r.hits).toEqual([])
})
