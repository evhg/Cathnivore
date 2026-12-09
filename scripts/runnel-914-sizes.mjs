// Plan item 914: the solved daily's result at each desktop size (?shotwin, reduced motion): where the card lands against
// the board's tiles, the spring house, Bea's garden and Cath; a shot each.
//   node scripts/runnel-914-sizes.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[1440, 900], [1280, 800], [1280, 720], [1100, 700], [1920, 1080]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp&shotwin&sky=noon,clear`)
  await p.waitForSelector('#win-strip:not([hidden])', { timeout: 20000 })
  await p.waitForTimeout(1500)
  const m = await p.evaluate(() => {
    const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    const el = document.getElementById('win-strip')
    return { mode: ['data-onboard', 'data-postcard', 'data-dock-top', 'data-dock-rail'].filter((a) => el.hasAttribute(a)), card: r('#win-strip'), board: r('#board'), spring: r('.spring-house'), garden: r('.bea-garden'), cath: r('#valley-cath:not([hidden])'), bea: r('.bea-garden .bea, .bea-garden [class*=bea-fig]') }
  })
  console.log(w, h, JSON.stringify(m))
  await p.screenshot({ path: `${tag}-${w}x${h}.png` })
  await ctx.close()
}
await b.close()
