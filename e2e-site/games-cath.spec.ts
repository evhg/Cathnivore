import { test, expect } from '@playwright/test'

// Plan item 987: Cath once, as host; the games as clean posters. Items 96-892 gave each /games/ poster its own Cath
// cut-out, which put five Caths in one 1440x900 viewport and covered the posters' art. Now the stall's Cath (the
// phone's mini Cath) is the only drawn Cath in view: with NIGHT SHIFT's key art, which is Cath herself, two at most,
// at a desktop's first screen and over a phone's first two. Each poster keeps its undrawn tag (outfit, pose, mood),
// the data the phone's mini Cath dresses from.
test('Cath once on /games/: two figures at most in view, none on the posters', async ({ page }) => {
  await page.goto('/games/')
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'))
  await page.waitForTimeout(1000)
  const vp = page.viewportSize()!
  const reach = vp.width < 600 ? vp.height * 2 : vp.height
  const m = await page.evaluate((reach) => {
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect()
      const s = getComputedStyle(e)
      return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < reach && r.right > 0 && r.left < innerWidth
    }
    const ns = document.querySelector('.hero-game-nightshift img')
    return {
      drawn: [...document.querySelectorAll('svg.cath')].filter(shown).length,
      nsArt: ns && shown(ns) ? 1 : 0,
      onPosters: [...document.querySelectorAll('.hero-game .hero-game-cath')].filter((e) => shown(e) || e.querySelector('svg')).length,
      tags: [...document.querySelectorAll<HTMLElement>('.hero-game .hero-game-cath')].map((e) => e.dataset.outfit),
    }
  }, reach)
  expect(m.onPosters).toBe(0)
  expect(m.drawn, JSON.stringify(m)).toBeLessThanOrEqual(1)
  expect(m.drawn + m.nsArt, JSON.stringify(m)).toBeLessThanOrEqual(2)
  expect(new Set(m.tags).size).toBe(4)
})
