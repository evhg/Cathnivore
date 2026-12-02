import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 800: the phone hand at 390 px shows five cards whole or peeking, each in-view card's picture 60 px tall or
// more, nothing laid over a card's text in the hand band, and a touched card held up at 1.15x.
for (const seed of ['7', '13'])
  test(`phone hand: five cards shown, 60 px pictures, text clear, a held card at 1.15x (seed ${seed})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the phone hand')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, seed)
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('[data-hand-card]').first().waitFor()
    await page.waitForTimeout(1200)
    const m = await page.evaluate(() => {
      const row = document.querySelector('.action-tray .actions')!
      const box = row.getBoundingClientRect()
      const cards = [...row.querySelectorAll<HTMLElement>(':scope > .action-item')].filter((c) => c.getBoundingClientRect().width > 0)
      const shown = cards.filter((c) => { const r = c.getBoundingClientRect(); return r.right > box.left + 8 && r.left < box.right - 8 })
      const whole = shown.filter((c) => { const r = c.getBoundingClientRect(); return r.left >= box.left - 3 && r.right <= box.right + 3 })
      const arts = whole.map((c) => c.querySelector('.action-art')?.getBoundingClientRect().height ?? 0)
      // every text run of a whole card: its centre's topmost element is inside that card
      const covered: string[] = []
      for (const c of whole)
        for (const t of c.querySelectorAll<HTMLElement>('.action-label, .action-name, .action-pick, .action-region')) {
          const r = t.getBoundingClientRect()
          if (r.width === 0) continue
          for (const x of [r.left + 3, r.left + r.width / 2, r.right - 3]) {
            const top = document.elementFromPoint(x, r.top + r.height / 2)
            if (top && !c.contains(top)) covered.push(`${t.textContent?.trim()} under ${top.className}`)
          }
        }
      return { shown: shown.length, whole: whole.length, arts, covered }
    })
    expect(m.shown).toBeGreaterThanOrEqual(5)
    for (const a of m.arts) expect(a).toBeGreaterThanOrEqual(60)
    expect(m.covered).toEqual([])
    const card = page.locator('.action-tray .actions > .action-item[data-hand-card]').nth(1)
    await card.locator('button').first().focus()
    await page.waitForTimeout(300)
    expect(await card.evaluate((e) => getComputedStyle(e).scale)).toBe('1.15')
  })
