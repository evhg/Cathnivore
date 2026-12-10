// Plan item 956 probe: Runnel's daily valley, the surveyor and the stakes' boxes against the tiles, the garden and the
// HUD (needs dist-site on :4180). node scripts/runnel-956-survey.mjs <out.png> [w h] [solved days this week, e.g. 2]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900, solvedN = 0] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const phone = +w < 600
const p = await b.newPage({ viewport: { width: +w, height: +h }, colorScheme: process.env.DARK ? 'dark' : 'light', ...(phone ? { hasTouch: true, isMobile: true } : {}) })
const today = new Date().toISOString().slice(0, 10)
const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
const results = {}
for (let i = 0; i < Math.min(+solvedN, dow); i++) results[new Date(Date.parse(`${today}T00:00:00Z`) - (dow - i) * 864e5).toISOString().slice(0, 10)] = { taps: 20, par: 20, ms: 60000 }
// (LAST=n: n days of last week solved too, for the SOLD board)
for (let i = 0; i < +(process.env.LAST ?? 0); i++) results[new Date(Date.parse(`${today}T00:00:00Z`) - (dow + 7 - i) * 864e5).toISOString().slice(0, 10)] = { taps: 20, par: 20, ms: 60000 }
await p.addInitScript((r) => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, results: r })), results)
await p.goto('http://localhost:4180/runnel/?nohelp'); await p.waitForTimeout(4000)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
  const meets = (a, q) => a.left < q.right && q.left < a.right && a.top < q.bottom && q.top < a.bottom
  const blocks = [...document.querySelectorAll('#board polygon.tile, .bea-garden, .hud, .spring-house, .host, #host-face, #host-line, .progress-tag')].map((e) => e.getBoundingClientRect())
  return [...document.querySelectorAll('[data-survey]')].map((e) => ({ what: e.dataset.survey, stakes: e.dataset.stakes, hidden: e.hidden, box: r(e), h: Math.round(e.getBoundingClientRect().height), hits: blocks.filter((q) => meets(e.getBoundingClientRect(), q)).length }))
})))
await p.screenshot({ path: out })
await b.close()
