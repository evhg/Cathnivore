import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 791: on Hollowell's Expand card (a long by-region line) the 'STAGE I' tag sat on the head line's
// 'Coast' and the (i) stood level with the head, over the chips' line (at 1280x800 on 'Saltmarsh'). The (i) is now
// in the card's top right corner with the stage beside it: neither meets any of the card's words.
for (const [w, h] of [[1440, 900], [1280, 800]] as const)
  test(`${w}x${h}: the Expand card's stage and (i) keep off its words`, async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'the desktop plan plaque')
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '13')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game').waitFor()
    await page.mouse.move(2, 2)
    await page.waitForTimeout(1000)
    const r = await page.evaluate(() => {
      const it = [...document.querySelectorAll('.plan-strip-item')].find((e) => e.querySelector('.plan-strip-target-full[data-long]'))
      if (!it) return null
      const words: DOMRect[] = []
      const wk = document.createTreeWalker(it, NodeFilter.SHOW_TEXT)
      const rg = document.createRange()
      while (wk.nextNode()) {
        const el = wk.currentNode.parentElement!
        if (el.closest('.plan-strip-stage, .tooltip-trigger, .sr-only') || el.getClientRects().length === 0) continue
        if (getComputedStyle(el).visibility === 'hidden') continue
        rg.selectNodeContents(wk.currentNode)
        for (const q of rg.getClientRects()) if (q.width > 0) words.push(q)
      }
      const hit = (a: DOMRect) => words.filter((q) => q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top).length
      const stage = it.querySelector('.plan-strip-stage')!.getBoundingClientRect()
      const info = it.querySelector(':scope > .tooltip-trigger')!.getBoundingClientRect()
      const card = it.getBoundingClientRect()
      return { stage: hit(stage), info: hit(info), apart: stage.right <= info.left, inside: info.right <= card.right + 0.5 && info.top >= card.top - 0.5 }
    })
    expect(r, 'the Expand card with a long by-region line').not.toBeNull()
    expect(r).toEqual({ stage: 0, info: 0, apart: true, inside: true })
  })
