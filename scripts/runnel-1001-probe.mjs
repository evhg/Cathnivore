// Plan item 1001: the solved board's width against the unsolved board's at each size, and the result card against
// Bea's garden (?shotwin, reduced motion). node scripts/runnel-1001-probe.mjs http://localhost:4180 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const sizes = process.env.SIZES ? JSON.parse(process.env.SIZES) : [[1440, 900], [1280, 800], [1920, 1080], [390, 844]]
for (const [w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  const tiles = () => p.evaluate(() => {
    const ps = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
    return ps.length ? Math.round(Math.max(...ps.map((q) => q.right)) - Math.min(...ps.map((q) => q.left))) : 0
  })
  await p.goto(`${base}/runnel/?nohelp&sky=noon,clear`)
  await p.waitForTimeout(2500)
  const before = await tiles()
  await p.goto(`${base}/runnel/?nohelp&shotwin&sky=noon,clear`)
  await p.waitForSelector('#win-strip:not([hidden])', { timeout: 20000 })
  await p.waitForTimeout(3000)
  const after = await tiles()
  const m = await p.evaluate(() => {
    const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    const el = document.getElementById('win-strip')
    const card = el.getBoundingClientRect(); const g = document.querySelector('.bea-garden')?.getBoundingClientRect()
    const cover = g && g.width ? Math.max(0, Math.min(card.right, g.right) - Math.max(card.left, g.left)) * Math.max(0, Math.min(card.bottom, g.bottom) - Math.max(card.top, g.top)) / (g.width * g.height) : -1
    return { mode: ['data-onboard', 'data-postcard', 'data-dock-top', 'data-dock-rail', 'data-peek'].filter((a) => el.hasAttribute(a)), card: r('#win-strip'), garden: r('.bea-garden'), cover: Math.round(cover * 100) }
  })
  console.log(w, h, 'tiles', before, '->', after, `${Math.round((after / before) * 100)}%`, JSON.stringify(m))
  await p.screenshot({ path: `${tag}-${w}x${h}.png` })
  await ctx.close()
}
await b.close()
