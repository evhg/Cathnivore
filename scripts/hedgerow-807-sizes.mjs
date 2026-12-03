// Plan item 807: the finale's medallion against a stop's at several window sizes (needs a dist-site preview on :4175).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 800], [1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto('http://localhost:4175/hedgerow/?2d')
  const stars = {}; for (let i = 1; i <= 13; i++) stars[String(i)] = 3
  await p.evaluate((s) => { localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true }, bank: {} })); localStorage.setItem('hedgerow:fog:v1', '2') }, stars)
  await p.reload(); await p.waitForTimeout(1200)
  const r = await p.evaluate(() => { const ws = [...document.querySelectorAll('li.act[data-act="2"] button.node > .level-num')].map((e) => e.getBoundingClientRect().width); return { stop: Math.max(...ws.slice(0, 9)), boss: ws[9] } })
  console.log(w, h, r.stop, r.boss, (r.boss / r.stop).toFixed(2))
  await p.close()
}
await b.close()
