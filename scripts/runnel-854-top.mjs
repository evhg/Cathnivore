// Plan item 854 probe: on a solved daily (?shotwin) at VW x VH, Bea's garden tag tried at each spot (top, under the
// fence, the left foot): its box, Bea's, and whether a tile lies under it (board polygons by elementFromPoint).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +(process.env.VW ?? 1440), height: +(process.env.VH ?? 900) } })
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/runnel/?shotwin&nohelp`)
await p.waitForTimeout(8000)
console.log(JSON.stringify(await p.evaluate(() => {
  const g = document.querySelector('.bea-garden'), sign = g.querySelector('.farm-sign')
  const bx = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
  const tileAt = (r) => { for (let y = r[1] + 2; y <= r[3] - 2; y += 4) for (let x = r[0] + 2; x <= r[2] - 2; x += 4) { const e = document.elementFromPoint(x, y); if (e?.closest?.('polygon.tile, .tile')) return [x, y] } return null }
  const out = { garden: bx(g), bea: bx(g.querySelector('.bea-runner')), now: g.dataset.signUnder ?? null }
  const was = g.dataset.signUnder
  for (const [k, v] of [['top', null], ['under', ''], ['foot', 'bea']]) {
    if (v === null) delete g.dataset.signUnder; else g.dataset.signUnder = v
    const r = bx(sign); out[k] = { box: r, tile: tileAt(r) }
  }
  if (was === undefined) delete g.dataset.signUnder; else g.dataset.signUnder = was
  return out
})))
await b.close()
