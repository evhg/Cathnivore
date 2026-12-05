// Plan item 859 probe: the Ghost on the class pick, held stance: the hand-to-sling gap (figurePose().strap) and a crop
// of her chest. VW/VH (default 1440x900), QUAL (default high), OUT.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.'
const vw = Number(process.env.VW ?? 1440), vh = Number(process.env.VH ?? 900), tag = process.env.TAG ?? `${vw}`
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: vw, height: vh } })
await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), process.env.QUAL ?? 'high')
await p.goto(`${base}/nightshift/?play${process.env.RS ? `&rs=${process.env.RS}` : ""}`)
await p.waitForFunction(() => window.cathodeFront?.scene()?.figurePose()?.kind === 'ghost', null, { timeout: 200000 })
await p.waitForFunction(() => window.cathodeFront.scene().vignette === null, null, { timeout: 40000 }).catch(() => console.log('vignette still up'))
await p.waitForTimeout(4000)
const pose = await p.evaluate(() => window.cathodeFront.scene().figurePose())
const face = await p.evaluate(() => window.cathodeFront.scene().figureBox(true))
console.log(JSON.stringify({ strap: pose.strap, hand: pose.hand, prop: pose.prop, body: face }))
await p.screenshot({ path: `${out}/ghost-${tag}.png` })
await b.close()
