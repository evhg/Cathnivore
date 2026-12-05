import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w,h] of [[1440,900],[1280,800],[1280,720],[1100,800],[1920,1080]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto('http://localhost:4180/cathnivore/?e2eHandFan=1'); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  const r = await p.evaluate(() => [...document.querySelectorAll('.setup-step .step-head')].map(e => { const s = e.querySelector('.step-words'); const rr = s.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(s).lineHeight)||0; return { t: s.textContent, w: Math.round(rr.width), h: Math.round(rr.height), hw: Math.round(e.getBoundingClientRect().width), fs: getComputedStyle(s).fontSize, over: Math.round(s.getBoundingClientRect().right - e.getBoundingClientRect().right) } }))
  console.log(w, h, JSON.stringify(r))
  if (w===1440) await p.screenshot({ path: process.env.OUT + '/setup-D.png' })
  await p.close()
}
await b.close()
