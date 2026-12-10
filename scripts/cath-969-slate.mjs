// Plan item 969 line 4 probe: the rail slate's (item 964) text sizes on screen at D (dist/ on :4173).
// node scripts/cath-969-slate.mjs <out.png> [w h]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.goto('http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(2000)
const r = await p.evaluate(() => {
  const svg = document.querySelector('.bea-page svg, .bea-chart')
  if (!svg) return null
  const k = svg.getBoundingClientRect().width / (svg.viewBox?.baseVal?.width || 1)
  return { k: Math.round(k * 100) / 100, texts: [...svg.querySelectorAll('text')].map((t) => `${t.getAttribute('class') ?? ''}:${(t.textContent ?? '').trim().slice(0, 22)}:${Math.round(parseFloat(getComputedStyle(t).fontSize) * k * 10) / 10}px`) }
})
console.log(JSON.stringify(r))
const box = await p.locator('.bea-page').first().boundingBox()
if (box) await p.screenshot({ path: out, clip: { x: box.x, y: box.y, width: box.width, height: box.height } })
await b.close()
