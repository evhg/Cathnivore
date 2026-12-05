// Plan item 854 probe: Hedgerow l27 (2D or 3D) at P/D in the sandbox, a frame after load, with the rack's packets'
// classes (cut/peek) and the CLOSER button's and Cath's line's boxes. OUT dir, MODE=2d|3d, SIZE=P|D.
import { chromium } from '@playwright/test'
const out = process.env.OUT ?? '.', mode = process.env.MODE ?? '2d', size = process.env.SIZE ?? 'P'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const ctx = await b.newContext(size === 'P' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } })
const p = await ctx.newPage()
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 3])), seenBefore: { 21: true, 27: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })))
await p.goto(`${base}/hedgerow/?sandbox=1&level=27${mode === '2d' ? '&2d' : ''}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(mode === '2d' ? 1500 : 6000)
// her docked advice covers the rack on a phone: fold it (a tap on it)
if (!process.env.KEEPDOCK) await p.locator('.cath-dock:not([hidden])').first().click({ timeout: 2000 }).catch(() => {})
await p.waitForTimeout(600)
if (process.env.SAY) await p.evaluate((t) => window.hedgerow.say?.(t), process.env.SAY)
await p.waitForTimeout(500)
console.log(JSON.stringify(await p.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
  return {
    packets: [...document.querySelectorAll('.tray > *')].map((k) => `${k.className.replace('tray-tower', '').trim()} ${box(k)}`),
    more: box(document.querySelector('.tray-more:not([hidden])')),
    closer: [...document.querySelectorAll('button')].filter((x) => /closer|wider/i.test(x.textContent ?? '')).map((x) => [x.className, box(x)]),
    say: [...document.querySelectorAll('[class*="say"], [class*="bubble"]')].filter((e) => e.getBoundingClientRect().width > 0).slice(0, 6).map((e) => [e.className, box(e), getComputedStyle(e).opacity]),
  }
})))
await p.screenshot({ path: `${out}/l27-${mode}-${size}.png` })
await b.close()
