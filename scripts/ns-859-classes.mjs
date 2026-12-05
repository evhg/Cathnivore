// Plan item 859: the five class poses on the pick, each held stance shot after its audition, with figurePose()
// (hand gaps). VW/VH (default 1440x900), DSF, QUAL (default high), OUT, BASE.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.'
const vw = Number(process.env.VW ?? 1440), vh = Number(process.env.VH ?? 900), tag = process.env.TAG ?? `${vw}`
const phone = vw < 600
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: Number(process.env.DSF ?? 1) })
await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), process.env.QUAL ?? (phone ? 'phone' : 'high'))
await p.goto(`${base}/nightshift/?play${phone ? '&rs=0.5' : ''}`)
await p.waitForFunction(() => window.cathodeFront?.scene()?.figurePose()?.kind === 'ghost', null, { timeout: 200000 })
for (const cls of ['ghost', 'butcher', 'gunslinger', 'wirewitch', 'fixer']) {
  if (cls !== 'ghost') await p.locator(`${phone ? '.cp-dot' : '.cp-opt'}[data-cls=${cls}]`).click()
  await p.waitForFunction((c) => { const s = window.cathodeFront.scene(); const f = s.figurePose(); return f.kind === c && f.w === 1 && s.vignette === null }, cls, { timeout: 150000 }).catch(() => console.log(cls, 'not settled'))
  await p.waitForTimeout(3000)
  const f = await p.evaluate(() => window.cathodeFront.scene().figurePose())
  console.log(cls, JSON.stringify({ prop: f.prop, gap: f.gap, strap: f.strap, holster: f.holster }))
  await p.screenshot({ path: `${out}/${cls}-${tag}.png` })
}
await b.close()
