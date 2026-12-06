// Plan item 898 probe: the 'Coming up' cards' convoy cars (CSS px) at D, level 27/34 (2D, and 3D with THREE=1), and
// whether each card and the column end whole. node scripts/hedgerow-898-convoy.mjs <out-prefix> [level]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const level = +(process.argv[3] ?? 27)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}; for (let i = 1; i < level; i++) stars[i] = 3
const mode = process.env.THREE ? '' : '2d&'
for (const [s, w, h] of (process.env.SIZES ?? 'D:1440x900,D2:1280x800,D3:1920x1080').split(',').map((x) => { const [n, d] = x.split(':'); return [n, ...d.split('x').map(Number)] })) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?${mode}sandbox=1`)
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', st), JSON.stringify({ version: 3, stars, seenBefore: { [level]: true }, seen: {}, tips: { all: true } }))
  await p.goto(`${base}/hedgerow/?${mode}sandbox=1&level=${level}`)
  await p.waitForFunction(() => !!document.querySelector('.round-chip-btn'), null, { timeout: 60000 })
  await p.waitForTimeout(3000)
  const m = await p.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, Math.round(q.width), Math.round(q.height)].map(Math.round) }
    const chips = [...document.querySelectorAll('.round-chip-btn')].filter((e) => e.checkVisibility()).map((c) => ({ card: r(c), cars: [...c.querySelectorAll('.round-convoy img')].map((i) => r(i).slice(2)) }))
    const panel = document.querySelector('.panel')
    return { chips, panel: panel && r(panel), strip: r(document.querySelector('.round-strip')) }
  })
  console.log(level, s, JSON.stringify(m))
  await p.screenshot({ path: `${out}-l${level}-${s}.png` })
  await p.close()
}
await b.close()
