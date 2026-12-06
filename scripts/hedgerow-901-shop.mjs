// Plan item 901 lines 2-3 probe: Hedgerow 2D at 1440x900, level 27 and 34 (seeded save), the shop rack and the field;
// prints the Cath's-pick sash and every cost tag's box. SITE_URL (default :4186). node scripts/hedgerow-901-shop.mjs <out>/<tag>
import { chromium } from '@playwright/test'
const tag = process.argv[2]
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const seed = (l) => { const stars = {}; for (let i = 1; i < l; i++) stars[i] = 3; return JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true } }) }
for (const level of [27, 34]) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
  await p.goto(`${base}/hedgerow/?2d&level=${level}`)
  await p.getByText('Play', { exact: true }).last().click({ timeout: 8000 }).catch((e) => console.log('no play', e.message.slice(0, 80)))
  await p.waitForTimeout(4000)
  console.log(level, JSON.stringify(await p.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
    return { sash: [...document.querySelectorAll('.tray-suggest')].map(r), pick: document.querySelector('.tray-tower[data-suggested]')?.dataset.kind, costs: [...document.querySelectorAll('.tray-tower')].map((t) => `${t.dataset.kind}:${r(t.querySelector('.build-cost') ?? t)}`) }
  })))
  await p.screenshot({ path: `${tag}-l${level}.png` })
  await p.close()
}
await b.close()
