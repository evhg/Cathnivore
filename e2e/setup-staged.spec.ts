import { expect, test, type Page } from '@playwright/test'

// Plan item 970: the upright phone Setup as a staged stall. At 390x844 and 375x667: step 2's board is 300 px wide or
// more; no control sits on the step rail's line (the Enlarge lens is in the board's top corner); each step is whole
// above Start with no page or sideways scroll and no producer card cut; the rail shows the picks made so far; the
// Setup's own text is 14 px or more (the board's drawn names aside, item 893 sizes those).

async function showStep(page: Page, i: number) {
  await page.locator('.setup-dot').nth(i).click()
  await expect(page.locator('.setup-dot').nth(i)).toHaveAttribute('aria-current', 'step')
  await expect.poll(() => page.locator('.setup-panel').nth(i).evaluate((p) => Math.abs(Math.round(p.getBoundingClientRect().left)))).toBeLessThanOrEqual(1)
  await page.waitForTimeout(350) // the board's deal-in settles
}

for (const [w, h] of [
  [390, 844],
  [375, 667],
] as const)
  test(`the phone Setup at ${w}x${h}: each step whole above Start, step 2's board 300 px wide, type 14 px+`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone layout')
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
    for (const i of [0, 1, 2]) {
      await showStep(page, i)
      const m = await page.evaluate((step) => {
        const box = (e: Element | null) => e?.getBoundingClientRect()
        const start = box(document.querySelector('.setup-start'))!
        const panel = document.querySelector(`.setup-panel[data-panel="${step + 1}"]`) as HTMLElement
        const dots = box(document.querySelector('.setup-dots'))!
        const lens = box(document.querySelector('.setup-board-zoom-chip'))!
        const cards = [...document.querySelectorAll('.producer-card')].map((c) => c.getBoundingClientRect())
        const small = [...document.querySelectorAll('.setup *')]
          .filter((e) => !e.closest('svg, .sr-only') && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()))
          .filter((e) => {
            const r = e.getBoundingClientRect()
            const cs = getComputedStyle(e)
            return r.width > 1 && r.height > 1 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && parseFloat(cs.fontSize) > 1
          })
          .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13.95)
          .map((e) => `${e.className}: ${getComputedStyle(e).fontSize} '${e.textContent!.trim().slice(0, 20)}'`)
        return {
          scroll: document.scrollingElement!.scrollHeight - innerHeight,
          sideways: document.scrollingElement!.scrollWidth - innerWidth,
          over: panel.scrollHeight - panel.clientHeight,
          panelBottom: panel.getBoundingClientRect().bottom,
          startTop: start.top,
          startBottom: start.bottom,
          board: box(document.querySelector('.setup-board-stage [data-opening-preview] .map'))!.width,
          lensOnRail: lens.bottom > dots.top && lens.top < dots.bottom,
          cardsCut: step === 0 ? cards.filter((r) => r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > start.top + 0.5).length : 0,
          small,
        }
      }, i)
      const s = `step ${i + 1}: ${JSON.stringify(m)}`
      expect(m.scroll, s).toBeLessThanOrEqual(0)
      expect(m.sideways, s).toBeLessThanOrEqual(0)
      expect(m.over, s).toBeLessThanOrEqual(1)
      expect(m.panelBottom, s).toBeLessThanOrEqual(m.startTop + 0.5)
      expect(m.startBottom, s).toBeLessThanOrEqual(h + 0.5)
      expect(m.lensOnRail, s).toBe(false)
      expect(m.cardsCut, s).toBe(0)
      expect(m.small, s).toEqual([])
      if (i === 1) expect(m.board, s).toBeGreaterThanOrEqual(300)
    }
  })

test('the phone Setup rail says the step showing and the picks made so far', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the upright phone layout')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  const dots = page.locator('.setup-dot')
  await expect(dots.nth(0)).toContainText("Who's at the stall")
  await expect(dots.nth(1).locator('.setup-dot-pick')).toHaveText(/The Ring/)
  await expect(dots.nth(2).locator('.setup-dot-pick')).toHaveText(/Normal/)
  await page.locator('.producer-card', { hasText: 'Tomas Reed' }).click()
  await page.locator('.producer-card', { hasText: 'Sol Abara' }).click()
  await showStep(page, 2)
  await page.locator('.setup-difficulty label').nth(2).click()
  await showStep(page, 1)
  await expect(dots.nth(0).locator('.setup-dot-pick')).toHaveText(/Mara & Sol/)
  await expect(dots.nth(2).locator('.setup-dot-pick')).toHaveText(/Hard/)
  await expect(dots.nth(1)).toContainText('Where you trade')
})
