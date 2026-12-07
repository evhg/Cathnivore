// Plan item 905 probe: Hollowell's convoy in 3D on the field (level 34 by default), P and D. Sends the first rounds
// in sandbox and shoots the lane once the vans are on it. A dist-site preview on :4186 (SITE_URL overrides).
// node scripts/hedgerow-905-convoy3d.mjs <out-prefix> [level]
import { chromium } from '@playwright/test'
const out = process.argv[2]
const level = +(process.argv[3] ?? 34)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}
for (let i = 1; i < level; i++) stars[i] = 3
for (const [s, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?sandbox=1`)
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', st), JSON.stringify({ version: 3, stars, seenBefore: { [level]: true }, seen: {}, tips: { all: true } }))
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.waitForTimeout(4000)
  // A lineup of the convoy's kinds along the lane (sandbox spawn), two of each, so the shot compares their outlines.
  const start = Number(process.env.START ?? 13)
  await p.evaluate(([kinds, start]) => kinds.forEach((k, i) => window.hedgerow.spawn(k, start + i * 1.5)), [(process.env.KINDS ?? 'lorry,steel,artic,transporter,sprinter,pickup').split(','), start])
  await p.waitForTimeout(Number(process.env.WAIT ?? 8000))
  const kinds = await p.evaluate(() => window.hedgerow.game().enemies.map((e) => e.kind + '@' + e.dist.toFixed(1)))
  console.log(s, JSON.stringify(kinds))
  await p.screenshot({ path: `${out}-${s}.png`, timeout: 120000 })
  await p.close()
}
await b.close()
