// Plan item 927: on the unsolved daily, how a wet channel reads against a dry one (computed colours, contrast), the
// fields count and the spring's size. Usage: BASE=http://localhost:4175 [OUT=dir] [DARK=1] node scripts/runnel-927-reach.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await p.goto(`${base}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('runnel:v1') ?? '{}'), version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/${process.env.Q ?? ''}`); await p.waitForTimeout(2500)
  if (process.env.Q?.includes('practice')) { await p.evaluate(() => window.runnelTest?.nearlySolve()); await p.waitForTimeout(1500) }
  const r = await p.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    const wet = document.querySelector('#board .cell.channel.wet .water')
    const dry = document.querySelector('#board .cell.channel:not(.wet) .groove-bed')
    const damp = document.querySelector('#board .cell.channel.damp .groove-bed, #board .cell.channel[data-damp] .groove-bed')
    const wc = wet && getComputedStyle(wet).stroke, dc = dry && getComputedStyle(dry).stroke
    const spring = document.querySelector('#board .cell.spring'), tile = document.querySelector('#board .cell.channel')
    const sw = spring?.getBoundingClientRect().width, tw = tile ? Math.sqrt(3) * 50 * tile.getScreenCTM().a : 0
    return { wetCells: document.querySelectorAll('#board .cell.wet').length, wet: wc, dry: dc, contrast: wc && dc ? +ratio(lum(rgb(wc)), lum(rgb(dc))).toFixed(2) : null, springW: Math.round(sw ?? 0), tileW: Math.round(tw), damp: damp && getComputedStyle(damp).stroke, fields: document.querySelector('.fields-count, #fields-count, [data-fields]')?.textContent?.trim() }
  })
  console.log(s, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/reach-${s}${process.env.DARK ? '-dark' : ''}.png` })
  await p.close()
}
await b.close()
