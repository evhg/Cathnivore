// Plan item 876 line 1 probe: the phone tray's 'n/10' pager against the More arrow, and any half (peek/cut) packet.
// Needs a dist-site preview (SITE, default :4186). LEVEL (27), OUT, TAG; D3=1 for 3D.
import { chromium } from '@playwright/test'
const base = process.env.SITE ?? 'http://localhost:4186'
const lv = process.env.LEVEL ?? '27'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext({ viewport: { width: +(process.env.W ?? 390), height: +(process.env.H ?? 844) }, deviceScaleFactor: process.env.W ? 1 : 2, ...(process.env.W ? {} : { hasTouch: true, isMobile: true }) })
const p = await c.newPage()
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate((lv) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])), seenBefore: { [lv]: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), lv)
await p.goto(`${base}/hedgerow/?sandbox=1&level=${lv}${process.env.D3 ? '' : '&2d'}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(3000)
// place a few towers beside the lane and send the round, as plan-shots does (her build coaching closes)
await p.evaluate(() => {
  const hg = window.hedgerow, g = hg.game()
  const path = [...(g.level.path ?? []), ...(g.level.path2 ?? [])]
  const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
  const spots = []
  for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
  spots.sort((a, b) => a[0] - b[0])
  let n = 0
  for (const [d, c, r] of spots) { if (n >= 6) break; if (d >= 1 && hg.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
  hg.arm?.(g); hg.sendWave(g, true)
})
for (let i = 0; i < 6; i++) { await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('.intro:not([hidden]) .intro-go')?.click()) }
await p.waitForFunction(() => (window.hedgerow.game().enemies?.length ?? 0) >= 8, null, { timeout: 45000 }).catch(() => {})
await p.waitForTimeout(+(process.env.WAIT ?? 1500))
console.log('badges', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.swarm-badge:not([hidden])')].map((e) => Math.round(e.getBoundingClientRect().width)))))
const r = await p.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
  const tray = document.querySelector('.tray')
  return { tray: box(tray), more: box(document.querySelector('.tray-more')), count: box(document.querySelector('.tray-count')), countText: document.querySelector('.tray-count')?.textContent,
    packets: [...document.querySelectorAll('.tray > .tray-tower')].map((k) => [k.className.replace('tray-tower', '').trim(), ...box(k)]).filter((x) => x[3] > 0 && x[1] < 400) }
})
console.log(JSON.stringify(r))
const t = r.tray
await p.screenshot({ path: `${process.env.OUT ?? '.'}/pager-${process.env.TAG ?? 'x'}.png`, clip: { x: 0, y: Math.max(0, t[1] - 30), width: 390, height: t[3] - t[1] + 60 } })
await p.screenshot({ path: `${process.env.OUT ?? '.'}/pager-full-${process.env.TAG ?? 'x'}.png` })
await b.close()
