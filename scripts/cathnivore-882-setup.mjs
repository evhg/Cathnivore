// Plan 882 line 3 probe: Quick Game's Setup at D; step 3's column (Cath's pins): its box, its children's boxes and the
// tallest empty band inside it. OUT=prefix, PORT, W/H.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[Number(process.env.W ?? 1440), Number(process.env.H ?? 900)]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`http://localhost:${process.env.PORT ?? 4173}/`)
  await p.waitForTimeout(800)
  await p.getByText('Quick Game').click()
  await p.waitForTimeout(1500)
  const m = await p.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
    const cols = [...document.querySelectorAll('.setup-step, [class*=setup-col], .setup-panel, section')].filter((e) => e.getBoundingClientRect().width > 150 && e.getBoundingClientRect().width < 700)
    return cols.slice(0, 8).map((c) => ({ cls: c.className, ...r(c), kids: [...c.children].map((k) => ({ cls: String(k.className).slice(0, 40), ...r(k) })) }))
  })
  console.log(JSON.stringify(m, null, 0))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}-${w}.png` })
  await p.close()
}
await b.close()
