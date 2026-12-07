// Plan item 906 probe: the boxes Cath's valley walk keeps clear of, at P after the solve.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const ctx = await b.newContext({ viewport: { width: +(process.env.W ?? 390), height: +(process.env.H ?? 844) }, hasTouch: !process.env.W })
const p = await ctx.newPage()
await p.goto('http://localhost:4194/runnel/?nohelp&shotsolve&sky=noon,clear')
await p.waitForSelector('[data-last]'); await p.waitForTimeout(1200)
await p.locator('[data-last]').click(); await p.waitForTimeout(4500)
console.log(await p.evaluate(() => {
  const r = (s) => [...document.querySelectorAll(s)].map((e) => { const q = e.getBoundingClientRect(); return `${s} ${Math.round(q.left)},${Math.round(q.top)} ${Math.round(q.width)}x${Math.round(q.height)}` })
  return ['.stage', '#valley-folk', '.host', '#host-face', '.win-strip', 'dialog[open]', '.bea-garden', '.spring-house', '.farm-sign', '.valley-feature:not([hidden])', '.valley-say:not([hidden])', '#valley-cath:not([hidden])'].flatMap(r).join('\n')
}))
await b.close()
