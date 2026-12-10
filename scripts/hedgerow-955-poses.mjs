// Plan item 955 probe: Pell's poses and line on the 2D field (needs dist-site on :4180).
// node scripts/hedgerow-955-poses.mjs <out-prefix> [w h level]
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
const read = () => p.evaluate(() => { const e = document.querySelector('.field-pell'); if (!e) return null; const l = e.querySelector('.field-pell-line'); const r = (x) => { const q = x.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }; return { pose: e.dataset.pellPose ?? '', box: r(e), line: l && !l.hidden ? { text: l.textContent, box: r(l), fs: getComputedStyle(l).fontSize } : null, cathBark: !document.querySelector('.cath-bark')?.hidden } })
console.log('build', JSON.stringify(await read()))
await p.screenshot({ path: `${out}-build.png` })
await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game()))
await p.waitForTimeout(500)
console.log('call', JSON.stringify(await read()))
await p.screenshot({ path: `${out}-call.png` })
await b.close()
