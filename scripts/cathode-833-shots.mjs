// Plan item 833: NIGHT SHIFT's title at P and D, with the wordmark's, the Ledger's and the menu column's boxes and
// the face/right-third luminance read from the frame. Usage: a dist-site preview on BASE, OUT=<dir> node scripts/cathode-833-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/i833'
const wait = Number(process.env.WAIT ?? 30000)
mkdirSync(out, { recursive: true })
const SIZES = {
  P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  D: { viewport: { width: 1440, height: 900 } },
}
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
})
for (const [s, o] of Object.entries(SIZES)) {
  if (only && !only.includes(s)) continue
  const ctx = await browser.newContext(o)
  const p = await ctx.newPage()
  await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), s === 'D' ? 'high' : 'phone')
  await p.goto(`${base}/nightshift/`); await p.waitForTimeout(wait)
  await p.screenshot({ path: `${out}/ns-title-${s}.png` })
  const info = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { cls: e.className, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), op: cs.opacity, vis: cs.visibility, disp: cs.display } }
    const all = [...document.querySelectorAll('body *')].filter((e) => /mark|logo|ledger|menu|front-title|front-list/i.test(typeof e.className === 'string' ? e.className : ''))
    return all.slice(0, 60).map(box)
  })
  for (const b of info) if (b && b.w > 0) console.log(s, JSON.stringify(b))
  await ctx.close()
}
await browser.close()
