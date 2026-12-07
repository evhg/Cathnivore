// Plan item 906: Runnel at the start and solved, P and D, logging the valley walker.
import { chromium } from '@playwright/test'
const tag = process.argv[2] ?? 'before'
const out = process.argv[3]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, vp, touch] of [['P', { width: 390, height: 844 }, true], ['D', { width: 1440, height: 900 }, false]]) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: touch })
  const p = await ctx.newPage()
  await p.goto('http://localhost:4194/runnel/?nohelp&shotsolve&sky=noon,clear')
  await p.waitForSelector('[data-last]'); await p.waitForTimeout(1200)
  await p.screenshot({ path: `${out}/${tag}-${n}-start.png` })
  console.log(n, await p.evaluate(() => { const w = document.getElementById('valley-walker'); return w ? JSON.stringify({ at: w.dataset.at, r: w.getBoundingClientRect().toJSON() }) : 'none' }))
  await p.locator('[data-last]').click(); await p.waitForTimeout(+(process.env.WAIT ?? 4500))
  await p.screenshot({ path: `${out}/${tag}-${n}-solved.png` })
  console.log(n, await p.evaluate(() => { const w = document.getElementById('valley-walker'); return w ? JSON.stringify({ at: w.dataset.at, r: w.getBoundingClientRect().toJSON() }) : 'none' }))
  await ctx.close()
}
await b.close()
