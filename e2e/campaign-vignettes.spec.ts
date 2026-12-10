import { test, expect } from '@playwright/test'

// Plan item 150: each chapter card is a painted scene of its regions with its producer at a stall; a won chapter's
// scene is coloured in (the co-op's bunting and the sun's rays), a locked one waits at dusk under a wax seal (item 279;
// on a phone's postcard the seal is on the card's back, item 967).
test('chapter scenes: the producer at a stall, bunting once won, sealed while locked', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })))
  await page.goto('/')
  await page.getByText('Campaign', { exact: false }).first().click()
  const arts = page.locator('[data-chapter-art]')
  // (on a wide desktop only the open chapter's card shows its scene; item 373 folds the rest to tabs)
  await expect(page.locator('.cmp-stop-next [data-chapter-art]')).toBeVisible()
  const states = await arts.evaluateAll((els) =>
    els.map((e) => ({
      state: (e as SVGElement).dataset.chapterArt,
      shapes: e.querySelectorAll('path, rect, circle, ellipse, polygon').length,
      stall: e.querySelectorAll('.cmp-vig-stall').length,
      bunting: e.querySelectorAll('.cmp-vig-bunting .cmp-vig-flag').length,
      // (plan item 967: a phone's postcard crops its print below the flap, so the seal is pressed on the card's back)
      sealed: e.classList.contains('is-sealed') && !!(e.querySelector('.cmp-vig-seal') ?? e.closest('.cmp-card')?.querySelector('.cmp-sealed-wax')),
    })),
  )
  expect(states.length).toBe(6)
  expect(states.map((s) => s.state)).toEqual(['done', 'current', 'locked', 'locked', 'locked', 'locked'])
  for (const s of states) {
    expect(s.shapes).toBeGreaterThanOrEqual(5)
    expect(s.stall).toBe(1)
    expect(s.bunting).toBe(s.state === 'done' ? 7 : 0)
    expect(s.sealed).toBe(s.state === 'locked')
  }
})
