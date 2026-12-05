// Plan item 854: Bea's garden tag vs Bea at the fence on a solved daily (?shotwin), P and D.
//   npm run build:site && npx vite preview --outDir dist-site --port 4180 &   then node scripts/runnel-854-bea.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [n, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }], ['D2', { width: 1280, height: 720 }]]) {
  const p = await b.newPage({ viewport: vp })
  await p.goto(`${base}/runnel/?shotwin&nohelp`)
  await p.waitForTimeout(+(process.env.WAIT ?? 6000))
  const r = await p.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null }
    return { under: document.querySelector('.bea-garden')?.dataset.signUnder ?? null, sign: box('.bea-garden .farm-sign'), bea: box('.bea-runner') }
  })
  const meet = r.sign && r.bea && r.sign[0] < r.bea[2] && r.bea[0] < r.sign[2] && r.sign[1] < r.bea[3] && r.bea[1] < r.sign[3]
  console.log(n, JSON.stringify(r), meet ? 'MEETS' : 'clear')
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/bea-${n}.png` })
  await p.close()
}
await b.close()
