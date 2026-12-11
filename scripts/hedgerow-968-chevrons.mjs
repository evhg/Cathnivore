// Plan item 968: the 3D lane's chevrons: how many stand, their glow at rest and just after a round is called, and a
// shot of each (P and D, level 27 and 34). Needs a dist-site preview (BASE, default :4180).
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const level of [27, 34]) for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((l) => { const s = {}; for (let i = 1; i < l; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: { all: true } })) }, level)
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.waitForTimeout(6000)
  const rest = await p.evaluate(() => window.hedgerow.chevrons3d())
  await p.screenshot({ path: `${out}/chev-${level}-${name}-rest.png` })
  await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game(), true))
  await p.waitForFunction(() => (window.hedgerow.chevrons3d()?.glow ?? 0) > 0.9, null, { timeout: 30000 }).catch(() => {})
  const lit = await p.evaluate(() => window.hedgerow.chevrons3d())
  await p.screenshot({ path: `${out}/chev-${level}-${name}-lit.png` })
  console.log(level, name, JSON.stringify({ rest, lit }))
  await p.close()
}
await b.close()
