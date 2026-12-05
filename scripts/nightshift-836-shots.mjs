// Plan item 836: probe the key-art lens. Serves dist-site on SITE_URL (default :4186). Each argument is a variant
// `name:push,orbit,furl[,dpr[,pan]]` (push 0 keeps the shipped lens); writes <out>/<name>.png and prints her face box and the canopy's box.
//   node scripts/nightshift-836-shots.mjs now:0,0,0 a:2.3,-0.22,1
import { chromium } from '@playwright/test'
import { writeFileSync, mkdirSync } from 'node:fs'
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const out = process.env.OUT ?? 'e2e/screenshots/836'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
await Promise.all(process.argv.slice(2).map(async (arg) => {
  const [name, spec] = arg.split(':')
  const [push, orbit, furl, dpr, pan] = spec.split(',').map(Number)
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr || 1 })
  await ctx.addInitScript((ka) => {
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' }))
    if (ka.push) window.__keyart = ka
  }, { push, orbit, furl, pan: pan || 0 })
  const p = await ctx.newPage()
  await p.goto(`${base}/nightshift/?shot&keyart&quality=high`, { timeout: 120_000 })
  await p.waitForFunction(() => (window.cathodeFront?.scene?.()?.stats?.frames ?? 0) >= 1, null, { timeout: 600_000, polling: 1000 })
  await p.waitForTimeout(8_000)
  await p.evaluate(() => { for (const el of document.querySelectorAll('body *')) if (el.tagName !== 'CANVAS' && !el.querySelector('canvas')) el.style.visibility = 'hidden' })
  await p.waitForTimeout(1500)
  writeFileSync(`${out}/${name}.png`, await p.screenshot())
  const m = await p.evaluate(() => { const s = window.cathodeFront.scene(); return { face: s.faceBox(), canopy: s.canopyBox() } })
  const f = m.face
  console.log(name, 'face', Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom), 'h%', ((f.bottom - f.top) / 900 * 100).toFixed(1), 'canopy', JSON.stringify(m.canopy && Object.fromEntries(Object.entries(m.canopy).map(([k, v]) => [k, Math.round(v)]))))
  await ctx.close()
}))
await b.close()
