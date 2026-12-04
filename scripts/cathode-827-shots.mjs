// Plan item 827: the street's first objective as a player sees it (stage 0, HUD up), at P (844x390 2x) and D, with
// the waypoint's plate, leader and projected marker positions written beside each shot.
//   npm run build:site && npx vite preview --outDir dist-site --port 4186 &
//   PLAYWRIGHT_CHROMIUM_PATH=... node scripts/cathode-827-shots.mjs <outdir>
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const out = process.argv[2] ?? '.'
const VP = { P: [844, 390, 'phone', 2, '&rs=0.5'], D: [1440, 900, 'high', 1, ''] }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
await Promise.all((process.env.VPS ?? 'P,D').split(',').map(async (s) => {
  const [w, h, q, dpr, rs] = VP[s]
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: s !== 'D' })
  await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), q)
  const p = await ctx.newPage()
  await p.goto(`${base}?play&class=ghost${rs}${process.env.EXTRA ?? ''}`, { timeout: 180_000 })
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400_000 })
  await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
  await p.waitForTimeout(Number(process.env.WAIT ?? 6000))
  const info = await p.evaluate(() => {
    const wp = document.querySelector('.hud-wp')
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round) }
    return { cls: wp?.className, px: wp?.style.getPropertyValue('--px'), py: wp?.style.getPropertyValue('--py'), plate: r(wp?.querySelector('.hud-wp-dist')), lead: r(wp?.querySelector('.hud-wp-lead')), ds: { ...wp?.dataset } }
  })
  writeFileSync(`${out}/street-${s}.json`, JSON.stringify(info, null, 1))
  await p.screenshot({ path: `${out}/street-${s}.png`, timeout: 300_000 })
  await p.close()
}))
await b.close()
