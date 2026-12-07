// Plan item 907: the upright NIGHT SHIFT title as a poster: shoot it at rest and with the drawer open at 390x844 and
// 360x780, and measure what covers her from head to waist. Usage: preview dist-site on :4180,
// OUT=<dir> [SIZES=390x844,...] [SAVE=<save.json>] node scripts/ns-907-title.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/ns907'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const sizes = (process.env.SIZES ?? '390x844,360x780').split(',').map((s) => { const [width, height] = s.split('x').map(Number); return { width, height } })
for (const vp of sizes) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.addInitScript((save) => {
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' }))
    if (save) localStorage.setItem('cathode.save', save)
  }, process.env.SAVE ? readFileSync(process.env.SAVE, 'utf8').trim() : '')
  await p.goto(`${base}/nightshift/?front=title&shot&t=8&quality=phone`)
  await p.waitForFunction(() => window.cathodeFront?.ready === true, null, { timeout: 150000 })
  await p.waitForTimeout(1500)
  await p.evaluate(() => window.cathodeFront.scene().setTime(8))
  await p.waitForTimeout(500)
  const measure = () => p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null }
    const s = window.cathodeFront.scene()
    const f = s.faceBox(), fig = s.figureBox(true)
    const rows = [...document.querySelectorAll('#menu .menu-item:not([hidden]), #drawer-pull')].map(box).filter(Boolean)
    const rowTops = [...new Set(rows.map((r) => Math.round(r.t / 10)))].length
    return { face: { l: Math.round(f.left), t: Math.round(f.top), r: Math.round(f.right), b: Math.round(f.bottom) }, body: { l: Math.round(fig.left), t: Math.round(fig.top), r: Math.round(fig.right), b: Math.round(fig.bottom) },
      menu: box(document.querySelector('#menu')), rowLines: rowTops, list: box(document.querySelector('.the-list')), hint: box(document.querySelector('#menu-hint')), tab: box(document.querySelector('#ledger-tab')) }
  })
  console.log(vp.width, 'rest', JSON.stringify(await measure()))
  await p.screenshot({ path: `${out}/rest-${vp.width}.png` })
  const t0 = Date.now()
  await p.click('#drawer-pull')
  await p.waitForTimeout(400)
  console.log(vp.width, 'open', JSON.stringify(await measure()))
  await p.screenshot({ path: `${out}/open-${vp.width}.png` })
  if (await p.$('#ledger-tab:not([hidden])')) {
    await p.click('#ledger-tab')
    await p.waitForTimeout(2000)
    console.log(vp.width, 'paper', JSON.stringify(await p.evaluate(() => { const r = document.getElementById('dossier').getBoundingClientRect(); const t = document.getElementById('ledger-tab').getBoundingClientRect(); const sc = document.getElementById('screen-title'); return [Math.round(r.top), Math.round(r.bottom), 'tab', Math.round(t.top), Math.round(t.bottom), sc.style.getPropertyValue('--list-h'), sc.className, getComputedStyle(document.getElementById('menu')).marginTop] })))
    await p.screenshot({ path: `${out}/ledger-${vp.width}.png` })
  }
  await ctx.close()
}
await browser.close()
