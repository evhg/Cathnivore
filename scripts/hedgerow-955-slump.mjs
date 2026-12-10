// Plan item 955 probe: at a forced win (sandbox, 2D) the depots go and the Hollowell speaker slumps at his lectern
// (needs dist-site on :4180). node scripts/hedgerow-955-slump.mjs <out.png> [w h level]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const vw = +(process.argv[3] ?? 1440), vh = +(process.argv[4] ?? 900); const level = +(process.argv[5] ?? 34)
const base = process.env.SITE_URL ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const seed = (l) => { const stars = {}; for (let i = 1; i < l; i++) stars[i] = 3; return JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, seen: {}, tips: { all: true } }) }
const p = await b.newPage({ viewport: { width: vw, height: vh } })
await p.goto(`${base}/hedgerow/?2d&sandbox=1`)
await p.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
await p.goto(`${base}/hedgerow/?2d&sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(2500)
await p.evaluate(() => { window.hedgerow.game().phase = 'won' })
await p.waitForTimeout(1200)
console.log(JSON.stringify(await p.evaluate(() => { const e = document.querySelector('.field-pell'); const q = e?.getBoundingClientRect(); return { pell: !!e, pose: e?.dataset.pellPose, box: q ? [q.left, q.top, q.right, q.bottom].map(Math.round) : null, depots: document.querySelectorAll('.depot').length } })))
await p.screenshot({ path: out })
await b.close()
