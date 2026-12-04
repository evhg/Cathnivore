// Plan item 845: each DOM counter's text colour against its own plate (WCAG ratio), l27/l34 at P and D, 2D sandbox,
// a round running.   node scripts/hedgerow-845-contrast.mjs   (a dist-site preview on :4175)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) for (const lv of [27, 34]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })
  const p = await ctx.newPage()
  await p.goto('http://localhost:4175/hedgerow/?sandbox=1&2d')
  await p.evaluate(([l, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: t })), [lv, tips])
  await p.goto(`http://localhost:4175/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.evaluate(() => { const g = window.hedgerow.game(); g.wave = Math.min(17, g.level.waves.length - 2); window.hedgerow.sendWave(g, true); document.getElementById('intro').hidden = true })
  await p.waitForTimeout(1500)
  const rows = await p.evaluate(() => {
    const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number)
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const out = []
    for (const e of document.querySelectorAll('.depot-board, .depot-board b, .gate-plate, .depot-rep')) {
      const cs = getComputedStyle(e)
      let bgEl = e, bg = cs.backgroundColor
      while (bgEl && (rgb(bg)[3] === 0 || bg === 'transparent')) { bgEl = bgEl.parentElement; bg = bgEl ? getComputedStyle(bgEl).backgroundColor : 'rgb(255,255,255)' }
      const a = lum(rgb(cs.color)), c = lum(rgb(bg))
      out.push(`${e.className || e.tagName} "${e.textContent.trim().slice(0, 14)}" ${cs.color} on ${bg} (${bgEl?.className}) ${((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)).toFixed(2)}`)
    }
    return out
  })
  console.log(n, lv, '\n ' + rows.join('\n '))
  await ctx.close()
}
await b.close()
