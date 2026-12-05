// Plan item 867: the Setup's Recommended chips against the portraits at D (badge bottom vs portrait top) and a crop.
//   node scripts/cathnivore-867-rec.mjs <out.png>   (needs a dist-site preview on :4194)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto('http://localhost:4194/cathnivore/?e2eHandFan=1'); await p.waitForTimeout(1500)
await p.getByText('Quick Game').click(); await p.waitForTimeout(1000)
const r = await p.evaluate(() => [...document.querySelectorAll('.recommended-badge')].map((e) => { const a = e.getBoundingClientRect(); const pt = e.closest('.producer-card').querySelector('.pc-portrait').getBoundingClientRect(); return { badgeBottom: a.bottom, portraitTop: pt.top, vis: getComputedStyle(e).display } }))
console.log(JSON.stringify(r))
await p.screenshot({ path: process.argv[2], clip: { x: 250, y: 80, width: 560, height: 220 } })
await b.close()
