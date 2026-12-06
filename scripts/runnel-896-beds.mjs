import { chromium } from '@playwright/test'
const b = await chromium.launch()
const today = new Date().toISOString().slice(0, 10)
const results = {}
for (let i = 1; i <= Number(process.argv[2] ?? 6); i++) results[new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)] = { number: 100 - i, timeMs: 60000, taps: 20, par: 22 }
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const p = await ctx.newPage()
await p.addInitScript((r) => { localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: r, bestPractice: {}, practiceSolved: 3, seenHelp: true })) }, results)
await p.goto('http://localhost:4186/runnel/')
await p.waitForTimeout(2500)
console.log(await p.evaluate(() => { const g = document.querySelector('.bea-garden'); return { tight: g.dataset.tight, gw: g.style.getPropertyValue('--gw'), w: Math.round(g.getBoundingClientRect().width), beds: [...document.querySelectorAll('#bea-crops > i')].map((i) => `${i.className.split(' ')[1]}${i.dataset.tuck !== undefined ? ':T' : ''}:${Math.round(i.getBoundingClientRect().width)}`).join(' ') } }))
await p.screenshot({ path: process.argv[3] ?? '/tmp/claude-0/s896/p7.png' })
await b.close()
