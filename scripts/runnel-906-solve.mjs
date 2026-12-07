// Plan item 906 probe: where Cath stands over time after a real practice solve at D (runnel-walker's last test).
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await p.goto('http://localhost:4175/runnel/?nohelp&practice')
await p.waitForSelector('#board .tiles > g.cell')
await p.evaluate(() => window.runnelTest.nearlySolve())
await p.locator('#board [data-last]').click()
for (let k = 0; k < 8; k++) {
  await p.waitForTimeout(700)
  console.log(k, await p.evaluate(() => { const e = document.getElementById('valley-walker'); const r = e.getBoundingClientRect(); const g = document.querySelector('.bea-garden').getBoundingClientRect(); return `stop ${e.dataset.stop} at ${e.dataset.at} ${Math.round(r.left)},${Math.round(r.top)} garden ${Math.round(g.left)},${Math.round(g.top)} ${Math.round(g.width)}x${Math.round(g.height)}` }))
}
if (out) await p.screenshot({ path: `${out}/solve-D.png` })
await b.close()
