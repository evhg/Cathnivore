// Plan item 867 line 6 probe: at D (l27, 2D) the suggested tray packet's 'Cath's pick' sash against its price tag.
// Needs a dist-site preview (SITE, default :4186). SANDBOX=0 plays with real Marks (the tag shows a price).
import { chromium } from '@playwright/test'
const base = process.env.SITE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])), seenBefore: { 27: true } })))
await p.goto(`${base}/hedgerow/?${process.env.SANDBOX === '0' ? '' : 'sandbox=1&'}level=27&2d`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(2500)
const r = await p.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
  const t = document.querySelector('.tray-tower[data-suggested]')
  return { kind: t?.dataset.kind, packet: box(t), sash: box(t?.querySelector('.tray-suggest')), cost: box(t?.querySelector('.build-cost')), costText: t?.querySelector('.build-cost')?.textContent }
})
console.log(JSON.stringify(r))
if (r.packet) await p.screenshot({ path: `${process.env.OUT ?? '.'}/tray-${process.env.TAG ?? 'x'}.png`, clip: { x: r.packet[0] - 30, y: Math.max(0, r.packet[1] - 20), width: r.packet[2] - r.packet[0] + 60, height: r.packet[3] - r.packet[1] + 40 } })
await p.screenshot({ path: `${process.env.OUT ?? '.'}/tray-full-${process.env.TAG ?? 'x'}.png` })
await b.close()
