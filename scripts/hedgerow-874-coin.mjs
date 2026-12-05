import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
const stars = {}; for (let i = 1; i <= 30; i++) stars[i] = 3
await p.goto('http://localhost:4180/hedgerow/')
await p.evaluate((st) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: st, seenBefore: { 21: true, 27: true } })), stars)
await p.goto('http://localhost:4180/hedgerow/'); await p.waitForTimeout(2500)
const n = p.locator('.node[data-level="35"]')
console.log(await n.evaluate((e) => { const l = e.querySelector('.level-landmark'); const out = []; for (let x = l; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.filter !== 'none' || c.opacity !== '1' || c.mixBlendMode !== 'normal') out.push([x.className?.baseVal ?? x.className, c.filter, c.opacity, c.mixBlendMode]) } return out }))
await n.locator('.level-num').screenshot({ path: process.env.OUT + '/coin35.png' })
await p.locator('.node[data-level="30"] .level-num').screenshot({ path: process.env.OUT + '/coin30.png' })
await b.close()
