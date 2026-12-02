// Plan item 803: every D sidebar label's contrast against what is drawn behind it: the commonest pixel in its box
// (from a screenshot, so paper textures and gradients count) against its text colour.
//   node scripts/hedgerow-803-contrast.mjs <base> [level] [w] [h]
import { chromium } from '@playwright/test'
const [base, level = '27', W = '1440', H = '900'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const p = await b.newPage({ viewport: { width: +W, height: +H }, colorScheme: process.env.DARK ? 'dark' : 'light' })
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { [l]: true } })), level)
await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}&2d`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(1500)
const shot = (await p.screenshot()).toString('base64')
const rows = await p.evaluate(async (png) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0)
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const L = (r, g, bl) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl)
  const parse = (s) => { const m = s.match(/[\d.]+/g).map(Number); return s.startsWith('color(') ? m.slice(0, 3).map((v) => v * 255) : m.slice(0, 3) }
  const out = []
  for (const root of document.querySelectorAll('.play #panel, .play .controls')) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n
    while ((n = walk.nextNode())) {
      const t = n.textContent.trim(); const el = n.parentElement
      if (!t || !el || el.closest('[hidden], .sr-only')) continue
      const r = el.getBoundingClientRect(); if (r.width <= 1 || r.height <= 1) continue
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden') continue
      const d = ctx.getImageData(Math.round(r.left), Math.round(r.top), Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height))).data
      const fg = parse(cs.color)
      // (the glyphs themselves left out: bold 13 px caps fill most of a line-height-1 box)
      const hist = new Map(); for (let i = 0; i < d.length; i += 4) { if (Math.abs(d[i] - fg[0]) + Math.abs(d[i + 1] - fg[1]) + Math.abs(d[i + 2] - fg[2]) < 90) continue; const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3); hist.set(k, (hist.get(k) ?? 0) + 1) }
      const top = [...hist].sort((a, b) => b[1] - a[1])[0]; if (!top) continue; const k = top[0]
      const bg = [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4]
      const a = L(...fg), z = L(...bg)
      const cr = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05)
      out.push([cr, `${cr.toFixed(2)} ${cs.fontSize} .${[...el.classList].join('.')} "${t.slice(0, 22)}" fg ${fg.map(Math.round)} bg ${bg}`])
    }
  }
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1])
}, shot)
for (const r of rows.slice(0, +(process.env.N ?? 25))) console.log(r)
await b.close()
