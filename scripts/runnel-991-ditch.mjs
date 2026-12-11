// Plan item 991 line 1 probe: the solved board's ditch to Bea's garden (start, end, length, stroke, hidden) at P and D.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  const p = await b.newPage({ viewport: vp })
  await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/runnel/?shotwin&nohelp`); await p.waitForTimeout(4000)
  console.log(vp.width, JSON.stringify(await p.evaluate(() => {
    const wrap = document.getElementById('runnel-ditch')
    const path = document.querySelector('#runnel-ditch .runnel-ditch')
    const deco = document.querySelector('.farm-deco').getBoundingClientRect()
    if (!path) return { none: true, hidden: wrap?.hasAttribute('hidden') }
    const len = path.getTotalLength(); const a = path.getPointAtLength(0); const z = path.getPointAtLength(len)
    const g = document.getElementById('bea-crops').getBoundingClientRect()
    const cs = getComputedStyle(path)
    return { hidden: wrap.hasAttribute('hidden'), full: wrap.hasAttribute('data-full'), start: [Math.round(deco.left + a.x), Math.round(deco.top + a.y)], end: [Math.round(deco.left + z.x), Math.round(deco.top + z.y)], len: Math.round(len), stroke: cs.stroke, w: cs.strokeWidth, op: cs.opacity, crops: [g.left, g.top, g.right, g.bottom].map(Math.round), d: path.getAttribute('d').slice(0, 120) }
  })))
}
await b.close()
