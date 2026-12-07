// Plan item 906: Cath's five walk stops (runnelTest.walkTo) on a fresh daily, shot at P and D.
//   node scripts/runnel-906-stops.mjs <base> <outdir> [tag]
import { chromium } from '@playwright/test'
const [base, out, tag = 'stops'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: process.env.DARK ? 'dark' : 'light' })
  const p = await ctx.newPage()
  await p.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'))
  await p.goto(`${base}/runnel/?nohelp`)
  await p.waitForSelector('#board .tiles > g.cell'); await p.waitForTimeout(800)
  for (const s of [0, 1, 2, 3, 4]) {
    await p.evaluate((s) => window.runnelTest.walkTo(s), s)
    await p.waitForTimeout(1600)
    console.log(n, s, await p.evaluate(() => { const r = document.getElementById('valley-walker').getBoundingClientRect(); return `${document.getElementById('valley-walker').dataset.at} ${Math.round(r.left)},${Math.round(r.top)}` }))
    await p.screenshot({ path: `${out}/${tag}-${n}-${s}.png` })
  }
  await ctx.close()
}
await b.close()
