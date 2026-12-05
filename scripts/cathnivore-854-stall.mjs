// Plan item 854 probe: the Setup's stall column at a narrow desktop (VW x VH, default 1100x800): its children in
// order with display, grid area, order and boxes. URL defaults to the :4180 site preview.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +(process.env.VW ?? 1100), height: +(process.env.VH ?? 800) } })
await p.goto(process.env.URL ?? 'http://localhost:4180/cathnivore/')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).waitFor()
await p.waitForTimeout(900)
console.log(await p.evaluate((sel) => {
  const ev = document.querySelector(sel)
  const out = []
  let host = ev.parentElement
  const cs0 = getComputedStyle(host)
  out.push(`parent ${host.className} ${cs0.display} areas=${cs0.gridTemplateAreas} rows=${cs0.gridTemplateRows} flexdir=${cs0.flexDirection}`)
  for (const c of host.children) {
    const r = c.getBoundingClientRect(); const cs = getComputedStyle(c)
    out.push(`  ${c.tagName.toLowerCase()}.${String(c.className).slice(0, 40)} ${cs.display} area=${cs.gridArea} order=${cs.order} pos=${cs.position} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} mt=${cs.marginTop}`)
  }
  return out.join('\n')
}, process.env.PROBE_SEL ?? '.setup .market-event'))
await b.close()
