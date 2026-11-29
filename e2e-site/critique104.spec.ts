import { expect, test } from '@playwright/test'

// Plan item 104: the bugs from the 2026-11-04 14:10 critique (e2e/screenshots/plan1104d), the site's share.

test('/games/ has landed by 1 s: the wordmark unblurred, the CTAs and the game posters opaque', async ({ page }) => {
  await page.goto('/games/')
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'))
  // The budget is read from the CSS (every letter's and reveal's last transition ends by 1 s), then the end
  // state once those transitions finish: a fixed 1 s wall-clock wait read a loaded CI runner's transitions
  // mid-flight (E2E on 24cba94a, a /games/-untouched commit).
  const budget = await page.evaluate(() => {
    const ms = (v: string) => v.split(',').map((t) => (t.trim().endsWith('ms') ? parseFloat(t) : parseFloat(t) * 1000))
    const end = (e: Element) => {
      const cs = getComputedStyle(e)
      const d = ms(cs.transitionDuration), w = ms(cs.transitionDelay), p = cs.transitionProperty.split(',').map((t) => t.trim())
      // Only what this test reads: the blur and the fade (the settle of the transform may run a little past).
      return Math.max(...d.map((x, i) => (/^(opacity|filter|all)$/.test(p[i % p.length] ?? '') ? x + (w[i % w.length] ?? 0) : 0)))
    }
    return Math.max(...[...document.querySelectorAll('.letter')].map(end))
  })
  expect(budget).toBeLessThanOrEqual(1000)
  await page.waitForTimeout(1000)
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target
    return t instanceof Element && (t.matches('.letter') || t.matches('.reveal'))
  }).map((a) => a.finished.catch(() => undefined))))
  const state = await page.evaluate(() => {
    const letters = [...document.querySelectorAll<HTMLElement>('.letter')]
    const reveals = [...document.querySelectorAll<HTMLElement>('.reveal')].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().top < innerHeight)
    return {
      letters: letters.length,
      blurred: letters.filter((e) => getComputedStyle(e).filter !== 'none' || Number(getComputedStyle(e).opacity) < 0.99).length,
      faint: reveals.filter((e) => Number(getComputedStyle(e).opacity) < 0.99).map((e) => e.className),
    }
  })
  expect(state.letters).toBeGreaterThan(0)
  expect(state.blurred).toBe(0)
  expect(state.faint).toEqual([])
  await expect(page.getByRole('link', { name: /Play today/ }).first()).toBeInViewport()
})

// Plan item 107: on a phone the NIGHT SHIFT poster's 18+ badge doesn't wrap onto a line of its own under the name.
test("the NIGHT SHIFT poster's 18+ badge has no line of its own", async ({ page }) => {
  await page.goto('/games/')
  await page.waitForTimeout(1200)
  // Plan item 530: on a phone the games are a swiped shelf of posters, so NIGHT SHIFT's is brought into view first.
  await page.evaluate(() => document.querySelector('.hero-game-nightshift')?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' }))
  await page.waitForTimeout(400)
  const r = await page.evaluate(() => {
    const name = document.querySelector<HTMLElement>('.hero-game-nightshift .hero-game-name')!
    const badge = name.querySelector<HTMLElement>('.badge-adult')!.getBoundingClientRect()
    const art = document.querySelector<HTMLElement>('.hero-game-nightshift .hero-game-art')!.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(name.firstChild!)
    const words = range.getBoundingClientRect()
    return { badge: [badge.top, badge.bottom, badge.left, badge.right], words: [words.top, words.bottom], art: [art.top, art.bottom, art.left, art.right], vw: innerWidth }
  })
  const [bt, bb, bl, br] = r.badge as [number, number, number, number]
  const besideName = bt < r.words[1]! && bb > r.words[0]!
  const onArt = bt >= r.art[0]! && bb <= r.art[1]! && bl >= r.art[2]! && br <= r.art[3]!
  expect(besideName || onArt).toBe(true)
  expect(br).toBeLessThanOrEqual(r.vw)
})
