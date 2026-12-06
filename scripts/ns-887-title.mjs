// Plan item 887: the upright NIGHT SHIFT title: shoot it at 390x844 and 360x780 and measure every UI box against
// her face-and-shoulders box. Usage: preview dist-site on :4180, OUT=<dir> node scripts/ns-887-title.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/ns887'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 780 }]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await p.goto(`${base}/nightshift/?front=title&shot&t=8&quality=phone`)
  await p.waitForFunction(() => window.cathodeFront?.ready === true, null, { timeout: 150000 })
  await p.waitForTimeout(1500)
  await p.evaluate(() => window.cathodeFront.scene().setTime(8))
  await p.waitForTimeout(500)
  const m = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null }
    const s = window.cathodeFront.scene()
    const f = s.faceBox(), fig = s.figureBox(true), n = s.neonBox(), sh = s.shoulderBox()
    const q = (sel) => [...document.querySelectorAll(sel)].map(box).filter(Boolean)
    return { face: { l: Math.round(f.left), t: Math.round(f.top), r: Math.round(f.right), b: Math.round(f.bottom) }, sh: { l: Math.round(sh.left), t: Math.round(sh.top), r: Math.round(sh.right), b: Math.round(sh.bottom) }, neon: { l: Math.round(n.left), t: Math.round(n.top), r: Math.round(n.right), b: Math.round(n.bottom) }, body: { l: Math.round(fig.left), t: Math.round(fig.top), r: Math.round(fig.right), b: Math.round(fig.bottom) },
      menu: box(document.querySelector('.menu')), rows: q('#menu .menu-item'), hint: box(document.querySelector('#menu-hint')), list: box(document.querySelector('.the-list')),
      wall: box(document.querySelector('#the-list-wall')), ledger: q('[class*=ledger]').slice(0, 3), title: box(document.querySelector('#title-sub')), logo: q('h1, .logo, .wordmark').slice(0, 2) }
  })
  console.log(vp.width, JSON.stringify(m))
  await p.screenshot({ path: `${out}/title-${vp.width}.png` })
  await ctx.close()
}
await browser.close()
