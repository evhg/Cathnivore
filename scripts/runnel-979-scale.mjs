// Plan item 979: Runnel's cast at one scale. The valley Cath's and the solve's Bea's drawn heights (their figures'
// painted boxes, not their element boxes) at P (390x844) and D (1440x900), on a solved board. BASE: a dist-site preview.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h, tag] of [[390, 844, 'P'], [1440, 900, 'D'], [375, 667, 'S']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  await p.goto(`${base}/runnel/?shotwin&nohelp`); await p.waitForTimeout(5000)
  const r = await p.evaluate(() => {
    // the painted box of an element's svg drawing, from its shapes' client rects
    const drawn = (el) => {
      if (!el || el.closest('[hidden]')) return null
      let t = 1e9, btm = -1e9, l = 1e9, rt = -1e9
      for (const s of el.querySelectorAll('path, circle, ellipse, rect, polygon, line, polyline')) {
        if (s.closest('defs, clipPath, mask')) continue
        const cs = getComputedStyle(s); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue
        const r = s.getBoundingClientRect(); if (r.width * r.height === 0) continue
        t = Math.min(t, r.top); btm = Math.max(btm, r.bottom); l = Math.min(l, r.left); rt = Math.max(rt, r.right)
      }
      return t < 1e9 ? { x: Math.round(l), y: Math.round(t), w: Math.round(rt - l), h: Math.round(btm - t) } : null
    }
    return { cath: drawn(document.querySelector('#valley-walker')), stop: document.querySelector('#valley-walker')?.dataset.stop, bea: drawn(document.querySelector('.bea-runner')) }
  })
  if (r.cath && r.bea) r.ratio = +(r.cath.h / r.bea.h).toFixed(2)
  console.log(tag, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/r979-${process.env.TAG ?? 'x'}-${tag}.png` })
  await p.close()
}
await b.close()
