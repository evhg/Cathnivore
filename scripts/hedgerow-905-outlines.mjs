// Plan item 905: Hollowell's convoy outlines measured at a 24 px cell (2D, from above as a Fleet level draws them and
// side-on): pairwise mask IoU (the spec wants every pair 0.75 or less: over 25% different). A dist-site preview on :4175.
// node scripts/hedgerow-905-outlines.mjs [cell]
import { chromium } from '@playwright/test'
const cell = Number(process.argv[2] ?? 24)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage()
await p.goto('http://localhost:4175/hedgerow/?sandbox=1&2d&level=34')
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
const r = await p.evaluate((cell) => {
  const hg = window.hedgerow
  const kinds = [...new Set(hg.game().level.waves.flat().map((g) => g.enemy))]
  const out = {}
  for (const above of [true, false]) {
    const sils = kinds.map((k) => [k, hg.enemySilhouette(k, cell, above)])
    const pairs = []
    for (let i = 0; i < sils.length; i++)
      for (let j = i + 1; j < sils.length; j++) {
        const a = sils[i][1].mask, c = sils[j][1].mask
        let and = 0, or = 0
        for (let q = 0; q < a.length; q++) { and += a[q] & c[q]; or += a[q] | c[q] }
        pairs.push([`${sils[i][0]}~${sils[j][0]}`, Math.round((and / Math.max(1, or)) * 100) / 100])
      }
    out[above ? 'above' : 'side'] = pairs.sort((x, y) => y[1] - x[1])
  }
  return { kinds, ...out }
}, cell)
console.log(JSON.stringify(r.kinds))
for (const k of ['above', 'side']) console.log(k, JSON.stringify(r[k].slice(0, 12)))
await b.close()
