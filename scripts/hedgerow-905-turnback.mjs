// Plan item 905 probe: a Fleet vehicle turned back on the 2D field (level 34): spawn one, run the round, zero its
// hp, and shoot the lane at a few moments after. A dist-site preview on :4186 (SITE_URL overrides).
// node scripts/hedgerow-905-turnback.mjs <out-prefix> [kind] [dist]   (REDUCED=1 for reduced motion, THREE=1 for 3D)
import { chromium } from '@playwright/test'
const out = process.argv[2]
const kind = process.argv[3] ?? 'steel'
const dist = +(process.argv[4] ?? 15)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const mode = process.env.THREE ? '' : '&2d'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}
for (let i = 1; i < 34; i++) stars[i] = 3
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })
await p.goto(`${base}/hedgerow/?sandbox=1${mode}`)
await p.evaluate((st) => localStorage.setItem('hedgerow:v1', st), JSON.stringify({ version: 3, stars, seenBefore: { 34: true }, seen: {}, tips: { all: true } }))
await p.goto(`${base}/hedgerow/?sandbox=1${mode}&level=34`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.waitForTimeout(2000)
await p.evaluate(([k, d]) => { const hg = window.hedgerow; hg.spawn(k, d); hg.sendWave(hg.game()) }, [kind, dist])
await p.waitForTimeout(600)
const at = await p.evaluate((k) => { const g = window.hedgerow.game(); const e = g.enemies.find((x) => x.kind === k); e.hp = 0; return e.dist }, kind)
console.log('killed at dist', at)
const t0 = Date.now()
for (const ms of [40, 200, 450, 700, 1000]) {
  const wait = ms - (Date.now() - t0)
  if (wait > 0) await p.waitForTimeout(wait)
  await p.screenshot({ path: `${out}-${ms}.png` })
}
await b.close()
