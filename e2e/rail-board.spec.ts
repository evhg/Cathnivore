import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 870: at D on round 1 the left rail is Mara's farm board, not a form: at most two boxed containers in
// the column (her wooden board with the partner's board pinned on it, and the goal card), and no empty band taller
// than 80 px. A box is an element with its own background, image or three drawn borders, not nested in another.
for (const [width, height] of [[1440, 900], [1280, 800]] as const)
  test(`the rail is one board and a card (${width}x${height})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'the desktop rail')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.mouse.move(2, 2)
    await page.waitForFunction(() => [...document.querySelectorAll('.desktop-col-left .goal-feature')].some((e) => e.getClientRects().length), null, { timeout: 20_000 })
    await page.waitForTimeout(800)
    const m = await page.evaluate(() => {
      const STOP = '.desktop-col-left, .desktop-col-left > .frame'
      const edge = document.querySelector('.desktop-col-left')!.getBoundingClientRect().right
      const own = (e: Element) => {
        const s = getComputedStyle(e)
        if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || +s.opacity < 0.05) return false
        const bg = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(s.backgroundColor)
        const bd = ['Top', 'Right', 'Bottom', 'Left'].filter((k) => {
          const w = parseFloat(s.getPropertyValue(`border-${k.toLowerCase()}-width`))
          return w > 0 && s.getPropertyValue(`border-${k.toLowerCase()}-style`) !== 'none' && !/, 0\)$/.test(s.getPropertyValue(`border-${k.toLowerCase()}-color`))
        }).length >= 3
        return bg || s.backgroundImage !== 'none' || bd
      }
      const boxes: string[] = []
      for (const e of document.querySelectorAll('.desktop-col-left *')) {
        const r = e.getBoundingClientRect()
        if (r.width < 60 || r.height < 24 || r.right > edge || r.bottom < 0 || r.top > innerHeight) continue
        if (e.closest('button, svg, .map-wrap') || !own(e) || e.matches(STOP)) continue
        let a = e.parentElement
        let nested = false
        while (a && !a.matches(STOP)) {
          if (own(a) && a.getBoundingClientRect().width >= 60) { nested = true; break }
          a = a.parentElement
        }
        if (!nested) boxes.push(e.className.toString())
      }
      const filled = new Uint8Array(innerHeight)
      for (const e of document.querySelectorAll('.desktop-col-left *')) {
        const r = e.getBoundingClientRect()
        if (r.right > edge || r.width < 1 || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
        const leaf = e.matches('img, svg, button, input, canvas') || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
        if (!leaf) continue
        for (let y = Math.max(0, Math.floor(r.top)); y < Math.min(innerHeight, Math.ceil(r.bottom)); y++) filled[y] = 1
      }
      let best = 0
      let run = 0
      for (let y = 0; y < innerHeight; y++) { run = filled[y] ? 0 : run + 1; best = Math.max(best, run) }
      return { boxes, best }
    })
    expect(m.boxes.length, m.boxes.join(' | ')).toBeLessThanOrEqual(2)
    expect(m.best, 'the tallest empty band').toBeLessThanOrEqual(80)
    // the counts are still read out
    await expect(page.locator('.desktop-col-left [data-player-mat] .ledger-value')).toHaveCount(3)
  })
