// Plan item 983: the phone map with its act strip pinned under the header as the road scrolls. Seeds 33 won, shoots
// the map at rest and scrolled by SCROLL px (default 260). node scripts/hedgerow-983-pin.mjs <base> <out>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[390, 844], [375, 667]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate(() => {
    const stars = {}; const seenBefore = {}
    for (let i = 1; i <= 40; i++) seenBefore[i] = true
    for (let i = 1; i <= 33; i++) stars[i] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: { all: true }, bank: {} }))
    localStorage.setItem('hedgerow:fog:v1', '4')
  })
  await p.reload(); await p.waitForSelector('#screen-select .node[data-level="34"] .you'); await p.waitForTimeout(1000)
  await p.screenshot({ path: `${tag}-${w}-rest.png` })
  await p.evaluate((d) => document.getElementById('levels').scrollBy(0, d), Number(process.env.SCROLL ?? 260))
  await p.waitForTimeout(600)
  const pins = await p.evaluate(() => [...document.querySelectorAll('.act-strip-pin')].map((e) => [e.dataset.act, e.hidden, Math.round(e.getBoundingClientRect().top)]))
  console.log(w, h, JSON.stringify(pins.filter((x) => !x[1])))
  await p.screenshot({ path: `${tag}-${w}-scrolled.png` })
  await p.close()
}
await b.close()
