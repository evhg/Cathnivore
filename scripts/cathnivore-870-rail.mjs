// Plan item 870: the desktop left rail as Mara's farm board. Shoots the Quick Game table at D (and P) on round 1 and
// lists the rail's visibly separate containers (own background, image or 3+ borders, not nested in another) and the
// tallest empty region in the left column. Usage: (preview on :4173) node scripts/cathnivore-870-rail.mjs <outprefix>
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'c870'
const base = process.env.BASE ?? 'http://localhost:4173'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of (process.env.SIZES ?? '1440x900,390x844').split(',').map(s => s.split('x').map(Number))) {
  const phone = w < 600
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { hasTouch: true, isMobile: true } : {}) })
  const p = await c.newPage()
  await p.goto(`${base}/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Start' }).click()
  if (!phone) await p.mouse.move(2, 2)
  await p.waitForTimeout(3500)
  await p.screenshot({ path: `${out}-${w}.png` })
  if (process.env.CROP && !phone) await p.screenshot({ path: `${out}-${w}-rail.png`, clip: { x: 0, y: 0, width: 360, height: h } })
  if (!phone) console.log(w, h, JSON.stringify(await p.evaluate((STOP) => {
    const map = document.querySelector('.desktop-col-left')?.getBoundingClientRect()
    const edge = map ? map.right : 340
    const own = (e) => {
      const s = getComputedStyle(e)
      if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
      if (+s.opacity < 0.05) return false
      const bg = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(s.backgroundColor)
      const img = s.backgroundImage !== 'none'
      const bd = ['Top', 'Right', 'Bottom', 'Left'].filter(k => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && !/, 0\)$/.test(s[`border${k}Color`])).length >= 3
      return bg || img || bd
    }
    const found = []
    for (const e of document.querySelectorAll('.desktop-col-left *')) {
      const r = e.getBoundingClientRect()
      if (r.width < 60 || r.height < 24 || r.right > edge || r.bottom < 0 || r.top > innerHeight) continue
      if (e.closest('button, svg, .map-wrap')) continue
      if (!own(e) || e.matches(STOP)) continue
      let a = e.parentElement, nested = false
      while (a && !a.matches(STOP)) { if (own(a)) { const ar = a.getBoundingClientRect(); if (ar.width >= 60 && ar.right <= edge) { nested = true; break } } a = a.parentElement }
      if (!nested) found.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round))
    }
    // tallest empty band: rows of the left column (x 10..edge-10) with no text/img/svg/button pixels
    const filled = new Uint8Array(innerHeight)
    for (const e of document.querySelectorAll('.desktop-col-left *')) {
      if (e.closest('.map-wrap')) continue
      const r = e.getBoundingClientRect()
      if (r.right > edge || r.width < 1 || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
      const leaf = e.matches('img, svg, button, input, canvas') || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
      if (!leaf) continue
      for (let y = Math.max(0, Math.floor(r.top)); y < Math.min(innerHeight, Math.ceil(r.bottom)); y++) filled[y] = 1
    }
    let best = 0, at = 0, run = 0
    for (let y = 0; y < innerHeight; y++) { if (filled[y]) run = 0; else { run++; if (run > best) { best = run; at = y - run + 1 } } }
    return { edge: Math.round(edge), containers: found, emptiest: [at, best] }
  }, '.desktop-col-left, .desktop-col-left > .frame'), null, 1))
  await c.close()
}
await b.close()
