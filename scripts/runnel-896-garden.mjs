// Plan item 896 probe: Bea's garden in the scene, with N earlier dailies solved this week: the plants before today's
// solve, just after it (the moment) and after a reload; their sizes. Needs a dist-site preview (SITE_URL, default :4186).
// node scripts/runnel-896-garden.mjs <outdir>/<tag> [earlierDays]
import { chromium } from '@playwright/test'
const [tag, nArg] = [process.argv[2], process.argv[3]]
const N = Number(nArg ?? 4)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const today = new Date().toISOString().slice(0, 10)
const results = {}
for (let i = 1; i <= N; i++) results[new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)] = { number: 100 - i, timeMs: 60000, taps: 20, par: 22 }
const plants = () => [...document.querySelectorAll("#bea-crops > i")].map((i) => {
  const parts = [...i.querySelectorAll("svg *")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
  const drawn = parts.length ? Math.max(...parts.map((r) => r.bottom)) - Math.min(...parts.map((r) => r.top)) : 0
  const s = i.querySelector('svg')?.getBoundingClientRect()
  return `${i.className.replace(/\s+/g, ".")}:${s ? Math.round(s.height) : 0}/${Math.round(drawn)}`
}).join(' ')
for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: name === 'P' ? 2 : 1, ...(name === 'P' ? { isMobile: true, hasTouch: true } : {}) })
  const p = await ctx.newPage()
  await p.addInitScript((r) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: r, bestPractice: {}, practiceSolved: 3, seenHelp: true }))
  }, results)
  await p.goto(`${base}/runnel/?shotsolve`)
  await p.locator('[data-last]').waitFor()
  await p.waitForTimeout(800)
  console.log(name, 'before', await p.evaluate(plants))
  await p.screenshot({ path: `${tag}-${name}-before.png` })
  await p.locator('[data-last]').click()
  await p.waitForTimeout(500)
  console.log(name, 'at 500ms', await p.evaluate(plants))
  await p.waitForTimeout(1500)
  console.log(name, 'after', await p.evaluate(plants))
  await p.waitForTimeout(3000)
  console.log(name, 'settled', await p.evaluate(plants), await p.evaluate(() => document.querySelector('.bea-garden')?.getAttribute('data-watered')))
  await p.screenshot({ path: `${tag}-${name}-settled.png` })
  await p.screenshot({ path: `${tag}-${name}-after.png` })
  await p.goto(`${base}/runnel/`)
  await p.waitForTimeout(1500)
  console.log(name, 'reload', await p.evaluate(plants), await p.evaluate(() => document.querySelector('.bea-garden')?.getAttribute('data-watered')))
  await p.screenshot({ path: `${tag}-${name}-reload.png` })
  await ctx.close()
}
await b.close()
