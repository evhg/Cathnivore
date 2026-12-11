// Plan item 985 probe: the computed paint of one dry straight channel's parts (stroke, width, opacity), light scheme.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/runnel/?nohelp`)
await p.waitForTimeout(1500)
console.log(JSON.stringify(await p.evaluate(() => {
  const c = [...document.querySelectorAll('#board .tiles > g.cell.channel:not(.wet)')].find((c) => c.querySelector('line.groove'))
  const out = {}
  for (const sel of ['.groove-cut', '.groove-lip', '.groove', '.bank:not(.sun)', '.bank.sun', '.bank-cast', '.bank-foot', '.groove-bed', '.ditch-mouth', '.hub-basin']) {
    const e = c.querySelector(sel); if (!e) continue
    const s = getComputedStyle(e); out[sel] = [s.stroke, s.strokeWidth, s.fill, s.opacity, s.display].join(' | ')
  }
  return out
}), null, 1))
await b.close()
