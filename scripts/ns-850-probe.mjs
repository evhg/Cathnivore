import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: Number(process.env.VW ?? 390), height: Number(process.env.VH ?? 844) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
if (process.env.ADULT) await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), process.env.QUAL ?? 'high')
const p = await ctx.newPage()
await p.goto((process.env.BASE ?? 'http://localhost:4180') + '/nightshift/' + (process.env.Q ?? ''))
const t0 = Date.now()
for (let i = 0; i < 10; i++) {
  await p.waitForTimeout(4000)
  const r = await p.evaluate(() => { const s = window.cathodeFront?.scene?.(); if (!s) return null; return { frames: s.stats.frames, face: s.faceBox(), push: document.querySelector('canvas[data-idle-push]')?.dataset.idlePush } })
  console.log(Math.round((Date.now()-t0)/1000), JSON.stringify(r))
  if (i % 3 === 2) await p.screenshot({ path: `/tmp/claude-0/s850/live-${i}.png` })
}
await b.close()
