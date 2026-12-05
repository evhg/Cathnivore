// Plan item 845: the TO GO board's text against what is really behind it, by pixels: each board's box shot with its
// text hidden, then the worst (lowest) WCAG ratio of the text colour against the 10th-percentile-contrast pixel.
// l27/l34 at P and D, 2D sandbox, round 18 running.   node scripts/hedgerow-845-pixels.mjs [shotdir]  (preview on :4175)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
const lum = ([r, g, bl]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl) }
const dec = await (await b.newContext()).newPage()
const ratio = (a, c) => (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) for (const lv of [27, 34]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })
  const p = await ctx.newPage()
  await p.goto('http://localhost:4175/hedgerow/?sandbox=1&2d')
  await p.evaluate(([l, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: t })), [lv, tips])
  await p.goto(`http://localhost:4175/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.evaluate(() => { const g = window.hedgerow.game(); g.wave = Math.min(17, g.level.waves.length - 2); window.hedgerow.sendWave(g, true); document.getElementById('intro').hidden = true })
  await p.waitForTimeout(1500)
  const boards = await p.evaluate(() => [...document.querySelectorAll('.depot-board')].map((e) => {
    const r = e.getBoundingClientRect(); const t = e.querySelector('b') ?? e; r.y += scrollY; r.x += scrollX
    return { x: r.x, y: r.y, w: r.width, h: r.height, color: getComputedStyle(t).color, bg: getComputedStyle(e).backgroundColor, text: e.textContent.trim() }
  }))
  const hits = await p.evaluate(() => {
    const ls = window.hedgerow.labels(); const out = []
    for (const a of ls) for (const b of ls) if (a !== b && a.kind < b.kind && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push(`${a.kind}x${b.kind}`)
    return { rosette: ls.some((l) => l.kind === 'rosette'), hits: out }
  })
  console.log(n, lv, 'labels', JSON.stringify(hits))
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/l${lv}-${n}.png` })
  await p.addStyleTag({ content: '.depot-board, .depot-board * { color: transparent !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; }' })
  await p.waitForTimeout(100)
  for (const bd of boards) {
    if (bd.w < 2) continue
    const shot = await p.screenshot({ clip: { x: bd.x, y: bd.y, width: bd.w, height: bd.h } })
    if (process.argv[2]) (await import('node:fs')).writeFileSync(`${process.argv[2]}/clip-l${lv}-${n}-${bd.text.replace(/\D/g, '')}.png`, shot)
    const data = await dec.evaluate(async (b64) => {
      const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext('2d'); x.drawImage(bm, 0, 0)
      return [...x.getImageData(0, 0, bm.width, bm.height).data]
    }, shot.toString('base64'))
    const tc = lum((bd.color.match(/[\d.]+/g) ?? []).map(Number))
    const rs = []
    for (let i = 0; i < data.length; i += 4) rs.push(ratio(tc, lum([data[i], data[i + 1], data[i + 2]])))
    rs.sort((a, b) => a - b)
    console.log(n, lv, JSON.stringify(bd.text), [bd.x, bd.y, bd.w, bd.h].map(Math.round).join(','), bd.color, 'plate', bd.bg, `p10 ${rs[Math.floor(rs.length * 0.1)].toFixed(2)} median ${rs[Math.floor(rs.length / 2)].toFixed(2)}`)
  }
  await ctx.close()
}
await b.close()
