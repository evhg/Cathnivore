// Plan item 969 line 5 probe: Hedgerow 3D, a phone's gate plates ('51 TO GO') against the queue's vehicles and the frame
// (needs dist-site on :4180). node scripts/hedgerow-969-plate3d.mjs <out.png> [w h level]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const vw = +(process.argv[3] ?? 390), vh = +(process.argv[4] ?? 844); const level = +(process.argv[5] ?? 27)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const seed = (l) => { const stars = {}; for (let i = 1; i < l; i++) stars[i] = 3; return JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, seen: {}, tips: { all: true } }) }
const p = await b.newPage({ viewport: { width: vw, height: vh }, hasTouch: vw < 600, isMobile: vw < 600 })
await p.goto('http://localhost:4180/hedgerow/?sandbox=1')
await p.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
await p.goto(`http://localhost:4180/hedgerow/?sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.waitForTimeout(12000)
if (process.env.WAVE) { await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game())); await p.waitForTimeout(1500); const ok = p.getByRole("button", { name: "Got it" }); if (await ok.isVisible().catch(() => false)) await ok.click(); await p.waitForTimeout(+process.env.WAVE) }
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
  const c = document.getElementById('canvas').getBoundingClientRect()
  const cars = (window.hedgerow.renderer().rungBoxes?.() ?? []).map((v) => [Math.round(c.x + v.x), Math.round(c.y + v.y), Math.round(c.x + v.x + v.w), Math.round(c.y + v.y + v.h)])
  const plates = [...document.querySelectorAll('.gate-plate:not([hidden]), .depot-board')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ cls: e.className, text: e.textContent.trim().slice(0, 16), box: r(e) }))
  const meets = (a, q) => a[0] < q[2] && q[0] < a[2] && a[1] < q[3] && q[1] < a[3]
  return { canvas: r(document.getElementById('canvas')), plates: plates.map((pl) => ({ ...pl, onCars: cars.filter((v) => meets(pl.box, v)).length })), cars: cars.length }
})))
await p.screenshot({ path: out })
await b.close()
