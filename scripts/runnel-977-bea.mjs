// Plan item 977 line 1: on a phone's solved board, Bea (after her run) against the tiles and the fields meter.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667], [412, 915]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/runnel/?shotwin&nohelp`); await p.waitForTimeout(5000)
  const r = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
    const bea = document.querySelector('.bea-runner svg') ?? document.querySelector('.bea-runner')
    const br = bea?.getBoundingClientRect()
    let hit = 0
    let deep = 0; if (br) for (const t of document.querySelectorAll('#board polygon.tile')) { const r = t.getBoundingClientRect(); const ox = Math.min(r.right, br.right) - Math.max(r.left, br.left), oy = Math.min(r.bottom, br.bottom) - Math.max(r.top, br.top); if (ox > 4 && oy > 4) { hit++; deep = Math.max(deep, Math.round(Math.min(ox, oy))) } }
    const meter = document.getElementById('progress-count')
    return { bea: box(bea), tilesUnderBea: hit, deep, prog: box(document.getElementById('progress-count')?.closest('[id]:not(#progress-count)') ?? null), meter: box(meter?.parentElement), meterCls: meter?.parentElement?.className, garden: box(document.querySelector('.bea-garden')) }
  })
  console.log(w, h, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/runnel-977-${w}.png` })
  await p.close()
}
await b.close()
