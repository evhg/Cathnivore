// Plan item 803: the Hedgerow D sidebar's text under 13 px, flat-background contrast (paper textures read as the page behind: treat as hints) and any panel that scrolls, at 1440x900 and 1280x800, 2D and 3D.
//   node scripts/hedgerow-803-probe.mjs <base> <out> <tag>   (LEVELS=27,40 picks levels; BEFORE=1 puts the tray back at 12 px)
import { chromium } from '@playwright/test'
const [base, out, tag] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[1440, 900], [1280, 800]]) for (const mode of ['2d', '3d']) for (const level of (process.env.LEVELS ?? '27,6').split(',').map(Number)) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { [l]: true } })), level)
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}${mode === '2d' ? '&2d' : ''}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(mode === '3d' ? 6000 : 1500)
  await p.evaluate(() => document.querySelector('.intro:not([hidden]) .intro-go')?.click())
  await p.waitForTimeout(800)
  if (process.env.BEFORE) await p.addStyleTag({ content: '.play .controls{--fs-label:0.75rem !important}' })
  await p.waitForTimeout(200)
  const small = await p.evaluate((W) => {
    const res = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walk.nextNode())) {
      const t = n.textContent.trim(); if (!t) continue
      const el = n.parentElement; const r = el.getBoundingClientRect()
      if (r.width === 0 || r.left < W * 0.68) continue
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue
      const fs = parseFloat(cs.fontSize)
      if (fs < 13) res.push(`${fs.toFixed(1)} ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${t.slice(0, 24)}" @${Math.round(r.left)},${Math.round(r.top)}`)
    }
    return res
  }, w)
  const extra = await p.evaluate((W) => {
    const lum = (c) => { const unit = c.startsWith('color('); const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= unit ? 1 : 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return [0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]), m[3] ?? 1] }
    const low = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walk.nextNode())) {
      const t = n.textContent.trim(); if (!t) continue
      const el = n.parentElement; const r = el.getBoundingClientRect()
      if (r.width === 0 || r.left < W * 0.68) continue
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.clipPath.includes('inset(50%')) continue
      let bg = null
      for (let a = el; a; a = a.parentElement) { const b = getComputedStyle(a).backgroundColor; if (b && !b.startsWith('rgba(0, 0, 0, 0)') && lum(b)[1] > 0.6) { bg = b; break } }
      if (!bg) continue
      const [L1] = lum(cs.color), [L2] = lum(bg)
      const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
      if (cr < 4.5) low.push(`${cr.toFixed(2)} "${t.slice(0, 20)}" ${cs.color} on ${bg}`)
    }
    const pn = document.querySelector('#panel')
    const sc = [...(pn ? [pn, ...pn.querySelectorAll('*')] : [])].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => `${e.id || e.className} ${e.scrollHeight}/${e.clientHeight}`)
    return { low, sc }
  }, w)
  console.log('  contrast<4.5 (flat bg only):', JSON.stringify(extra.low)); console.log('  scrolls:', JSON.stringify(extra.sc))
  console.log(`== ${w} ${mode} l${level}: ${small.length} under 13px`); for (const s of small) console.log('  ' + s)
  await p.screenshot({ path: `${out}/${tag}-${w}-${mode}-l${level}.png` })
  await ctx.close()
}
await b.close()
