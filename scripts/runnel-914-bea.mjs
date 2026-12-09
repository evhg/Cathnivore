// Plan item 914: Bea's drawn height (her figure's parts, not her box) once she has run out to her garden after a real
// solve (?shotsolve, the last tap), at P and D; a crop of the garden each.
//   node scripts/runnel-914-bea.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['P360', 360, 780, true], ['D', 1440, 900, false], ['D1280', 1280, 800, false], ['D1100', 1100, 700, false]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp&shotsolve&sky=noon,clear`)
  await p.waitForSelector('[data-last]')
  await p.waitForTimeout(400)
  await p.locator('[data-last]').click()
  await p.waitForSelector('#win-strip:not([hidden])')
  await p.waitForTimeout(1500)
  const m = await p.evaluate(() => {
    const bea = document.querySelector('.bea-runner')
    const parts = [...(bea?.querySelectorAll('svg *:not(g):not(title)') ?? [])].filter((e) => !e.closest('.ga-water') && !e.classList.contains('ga-soil')).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
    const drawn = parts.length ? Math.max(...parts.map((r) => r.bottom)) - Math.min(...parts.map((r) => r.top)) : 0
    const box = bea?.getBoundingClientRect()
    const meet = (a, q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return !!b && b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }
    return { drawn: Math.round(drawn), box: box && [Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height)], garden: (() => { const g = document.querySelector('.bea-garden').getBoundingClientRect(); return [Math.round(g.left), Math.round(g.top), Math.round(g.width), Math.round(g.height)] })(), onCard: box ? meet(box, '#win-strip') : null }
  })
  console.log(n, JSON.stringify(m))
  await p.screenshot({ path: `${tag}-${n}.png` })
  await ctx.close()
}
await b.close()
