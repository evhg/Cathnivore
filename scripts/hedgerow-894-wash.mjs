import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d')
await p.evaluate(([s, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 27: true }, tips: t })), [stars, tips])
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d&level=27')
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.evaluate(() => { const hg = window.hedgerow, g = hg.game(); let n = 0; for (let r = 0; r < g.level.rows && n < 8; r++) for (let c = 0; c < g.level.cols && n < 8; c++) if (hg.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++; hg.arm?.(g); hg.sendWave(g, true) })
const report = async (tag) => {
  const info = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 300 && r.height > 600 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.02 && (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backdropFilter !== 'none') && e.tagName !== 'CANVAS' }).map((e) => `${e.tagName}.${e.className} op=${getComputedStyle(e).opacity} bg=${getComputedStyle(e).backgroundColor} bf=${getComputedStyle(e).backdropFilter}`))
  await p.screenshot({ path: `${process.argv[2]}/wash-${tag}.png` })
  console.log(tag, JSON.stringify(info))
}
for (let i = 0; i < 12; i++) { await p.waitForTimeout(700); const c = await p.evaluate(() => { const go = document.querySelector('.intro:not([hidden]) .intro-go'); go?.click(); return !!go }); if (c) { console.log('closed guide at', i); await p.waitForTimeout(150); await report('after-close-150') } }
await report('late')
await p.waitForTimeout(3000); await report('late3')
await b.close()
