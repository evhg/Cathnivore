// Plan item 982: the river rising by the round. Shoots a flood level (default 34) in its build phase at each round
// from two before the creep to the flood itself. Usage (dist-site preview on :4180):
//   node scripts/hedgerow-982-creep.mjs <outPrefix> [level] [2d|3d]
import { chromium } from 'playwright'
const [out, lvArg = '34', mode = '2d'] = process.argv.slice(2)
const lv = Number(lvArg)
const base = process.env.SITE_URL ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [tag, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 })
  const q = mode === '2d' ? '&2d' : ''
  await p.goto(`${base}/hedgerow/?sandbox=1${q}`)
  await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true }, settings: { keepGoing: false } })) })
  await p.goto(`${base}/hedgerow/?sandbox=1${q}&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  const fw = await p.evaluate(() => window.hedgerow.game().level.setPieces.find((s) => s.kind === 'flood').wave)
  for (let w = fw - 4; w <= fw; w++) {
    await p.evaluate((w) => { window.hedgerow.game().wave = w }, w)
    await p.waitForTimeout(mode === '2d' ? 400 : 4000)
    if (mode !== '2d') console.log(tag, w - fw, await p.evaluate(() => { const r = window.hedgerow.renderer(); const c = r.pieces?.creep; return c ? `creep ${c.count} at y ${c.matrixWorld.elements[13].toFixed(2)} visible ${c.visible}` : 'no creep' }))
    await p.screenshot({ path: `${out}-${tag}-w${w - fw}.png`, timeout: 120000 })
  }
  await p.close()
}
await b.close()
