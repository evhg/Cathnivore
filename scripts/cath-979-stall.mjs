// Plan item 979: Cathnivore's setup stall at D: Cath's head beside the picked pair's heads (painted boxes of
// .cath-head and .fig-head), 1440x900 and 1280x800. BASE: a dist-site preview. OUT/TAG for shots.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800], [1920, 1080]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/cathnivore/`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } }
    return { cath: box(document.querySelector('.setup-cath-stand .cath-art .cath-head')), art: box(document.querySelector('.setup-cath-stand .cath-art')), pair: [...document.querySelectorAll('.stall-pair-fig:not([data-leaving]) .fig-head')].map(box), stand: box(document.querySelector('.setup-cath-stand')) }
  })
  const ph = Math.max(...r.pair.map((q) => q.h))
  console.log(w, h, JSON.stringify(r), 'head width ratio', r.cath ? (r.cath.w / Math.max(...r.pair.map((q) => q.w))).toFixed(2) : '-')
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/stall-${process.env.TAG ?? 'x'}-${w}.png` })
  await p.close()
}
await b.close()
