// Plan item 830: the campaign atlas fills with colour. Shots P (390x844, 2x) and D with 0, 3 and 6 chapters won, and a
// probe: each region's mean saturation (HSV, 0-100) over a ring of its face (clear of the landmark at its middle),
// freed regions apart from held ones.
// Usage: npx vite preview --outDir dist-site --port 4186 &  OUT=<dir> TAG=before node scripts/campaign-830-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4186/cathnivore/'
const out = process.env.OUT ?? 'e2e/screenshots/c830'
const tag = process.env.TAG ?? 'now'
const key = 'cathnivore:campaign:v1'
const CH = ['fresh-meat', 'word-of-mouth', 'growing-season', 'the-plan', 'friends-in-low-places', 'kingsmarket']
mkdirSync(out, { recursive: true })
const SIZES0 = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const SIZES = process.env.ONLY ? { [process.env.ONLY]: SIZES0[process.env.ONLY] } : SIZES0
for (const [s, o] of Object.entries(SIZES)) {
  for (const won of [0, 3, 6]) {
    const ctx = await browser.newContext({ ...o, reducedMotion: 'reduce', colorScheme: process.env.DARK ? 'dark' : 'light' })
    const p = await ctx.newPage()
    await p.addInitScript(([k, c]) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: c, tutorialDone: true })), [key, CH.slice(0, won)])
    if (process.env.CSS) await p.addInitScript((css) => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.append(st) }), process.env.CSS)
    await p.goto(base)
    await p.getByText('Campaign', { exact: false }).first().click()
    await p.mouse.move(2, 2)
    await p.waitForTimeout(1800)
    await p.screenshot({ path: `${out}/${tag}-${s}-won${won}.png` })
    // the land's colour, not the markers on it (the chapter's pennant is dyed the chapter's colour)
    await p.evaluate(() => document.querySelector('.cmp-map-pennant')?.setAttribute('visibility', 'hidden'))
    const png = (await p.screenshot()).toString('base64')
    const sat = await p.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const g = c.getContext('2d'); g.drawImage(img, 0, 0)
      const k = img.width / innerWidth
      const res = { freed: [], held: [] }
      for (const r of document.querySelectorAll('[data-region]')) {
        const face = r.querySelector('.cmp-map-ground')
        if (!face) continue
        const b = face.getBoundingClientRect()
        if (b.width < 4 || b.bottom < 0 || b.top > innerHeight) continue
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2, rad = Math.min(b.width, b.height) / 2
        // a grid over the hex face (inside 0.85 of its inner radius), so the reading is the region's colour as seen,
        // not a thin ring that can land on one overlay
        let S = 0, n = 0
        for (let gy = -1; gy <= 1; gy += 0.1) for (let gx = -1; gx <= 1; gx += 0.1) {
          if (Math.hypot(gx, gy) > 0.85) continue
          const x = cx + gx * rad, y = cy + gy * rad
          const d = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data
          const mx = Math.max(d[0], d[1], d[2]), mn = Math.min(d[0], d[1], d[2])
          S += mx ? ((mx - mn) / mx) * 100 : 0; n++
        }
        ;(r.getAttribute('data-liberated') === 'true' ? res.freed : res.held).push(+(S / n).toFixed(1))
      }
      return res
    }, png)
    const mean = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-')
    console.log(s, 'won', won, 'freed', mean(sat.freed), JSON.stringify(sat.freed), 'held', mean(sat.held), JSON.stringify(sat.held))
    await ctx.close()
  }
}
await browser.close()
