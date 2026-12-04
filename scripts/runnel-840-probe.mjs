// Plan item 840: the desktop rail as one almanac. Lists the visibly separate containers in the left column at 1440x900
// (elements with their own background or border, not nested in another such element) and the how-to line's size and top.
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'r840'
const port = process.env.PORT ?? '4180'
const dark = process.env.DARK === '1'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of (process.env.SIZES ?? '1440x900').split(',').map(s => s.split('x').map(Number))) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' })
  const p = await c.newPage()
  await p.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
  await p.goto(`http://localhost:${port}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`http://localhost:${port}/runnel/${process.env.Q ?? ''}`); await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}-${w}${dark ? '-dark' : ''}.png` })
  console.log(w, h, JSON.stringify(await p.evaluate(() => {
    const board = document.querySelector('#board').getBoundingClientRect()
    const own = (e) => {
      const s = getComputedStyle(e)
      if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) return false
      const bg = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(s.backgroundColor)
      const img = s.backgroundImage !== 'none'
      const bd = ['Top', 'Right', 'Bottom', 'Left'].filter(k => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && !/, 0\)$/.test(s[`border${k}Color`])).length >= 3
      return bg || img || bd
    }
    const found = []
    for (const e of document.querySelectorAll('.app *')) {
      const r = e.getBoundingClientRect()
      if (r.width < 60 || r.height < 24 || r.right > board.left || r.bottom < 0 || r.top > innerHeight) continue
      if (e.closest('#board, .stage, button, [role=tab], svg')) continue
      if (!own(e)) continue
      if (e.closest('.host')?.getBoundingClientRect().width < 4) continue
      let a = e.parentElement, nested = false
      while (a && a !== document.body) { if (own(a)) { const ar = a.getBoundingClientRect(); if (ar.width >= 60 && ar.right <= board.left) { nested = true; break } } a = a.parentElement }
      if (!nested) found.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round))
    }
    const hint = [...document.querySelectorAll('.host-line, #hint, .valley-say')].map(e => { const r = e.getBoundingClientRect(); return e.id + ' ' + e.className + ' fs=' + getComputedStyle(e).fontSize + ' top=' + Math.round(r.top) + ' h=' + Math.round(r.height) + ' "' + e.textContent.slice(0, 60) + '"' })
    return { containers: found, hint }
  }), null, 1))
  await c.close()
}
await b.close()
