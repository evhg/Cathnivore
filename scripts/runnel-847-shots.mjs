// Plan item 847: a real solve (`?shotsolve`, then the last tap) shot through the payoff at P and D; logs the garden's
// box against the board's width, each field's light time (window.__runnelSolve) and when the result card opened.
//   SITE_OUT=<dir> npx tsx scripts/build-site.ts --only=runnel && npx vite preview --outDir <dir> --port 4194 &
//   node scripts/runnel-847-shots.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp&shotsolve&sky=noon,clear`)
  await p.waitForSelector('[data-last]')
  await p.waitForTimeout(500)
  const t0 = Date.now()
  await p.locator('[data-last]').click()
  let t = 0
  for (const ms of (process.env.TIMES ?? '400,1000,1600,2300,3500').split(',').map(Number)) {
    await p.waitForTimeout(Math.max(0, ms - t)); t = ms
    const m = await p.evaluate(() => {
      const bd = document.getElementById('board').getBoundingClientRect()
      const g = document.querySelector('.bea-garden')?.getBoundingClientRect()
      const strip = document.querySelector('.win-strip:not([hidden])')
      return { boardW: Math.round(bd.width), garden: g && [Math.round(g.left), Math.round(g.top), Math.round(g.width), Math.round(g.height)], share: g && Math.round((100 * g.width) / bd.width), strip: !!strip, solve: window.__runnelSolve }
    })
    console.log(n, ms, Date.now() - t0, JSON.stringify(m))
    await p.screenshot({ path: `${tag}-${n}-${ms}.png` })
  }
  await ctx.close()
}
await b.close()
