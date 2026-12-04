// Plan item 832: Cath's pick sash against the packet's price tag, level 27 in 2D (D and the 1280x800 desktop):
// logs the sash, the tag and any overlap, and crops the tray.   node scripts/hedgerow-832-pick.mjs <port> <out-prefix>
import { chromium } from '@playwright/test'
const [port = '4175', out = '/tmp/h832'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const lvl of ['27', '12', '34'])
for (const [n, w, h] of [['D', 1440, 900], ['D2', 1280, 800]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  const base = `http://localhost:${port}`
  const stars = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [String(i + 1), 3]))
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true }
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, tips: t })), [stars, tips, lvl])
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lvl}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const s = document.querySelector('.tray-tower[data-suggested]')
    if (!s) return { none: true }
    const box = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
    const sash = box(s.querySelector('.tray-suggest')), cost = box(s.querySelector('.build-cost'))
    const hit = sash && cost && sash[0] < cost[2] && cost[0] < sash[2] && sash[1] < cost[3] && cost[1] < sash[3]
    return { kind: s.dataset.kind, sash, cost, packet: box(s), hit, sashFits: s.querySelector('.tray-suggest').scrollWidth <= s.querySelector('.tray-suggest').clientWidth }
  })
  console.log(lvl, n, JSON.stringify(r))
  const pk = r.packet
  if (pk) await p.screenshot({ path: `${out}-l${lvl}-${n}.png`, clip: { x: Math.max(0, pk[0] - 60), y: Math.max(0, pk[1] - 30), width: 260, height: 160 } })
  await ctx.close()
}
await b.close()
