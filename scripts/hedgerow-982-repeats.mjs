// Plan item 982: the 2D margins' identical pieces (the act's margin pieces and the scatter's standalone props) within 300 px of each other, per level, at D (or SIZE=P).
// Usage (dist-site preview on :4180): node scripts/hedgerow-982-repeats.mjs [from] [to]
import { chromium } from 'playwright'
const [from = 1, to = 40] = process.argv.slice(2).map(Number)
const base = process.env.SITE_URL ?? 'http://localhost:4180'
const vp = process.env.SIZE === 'P' ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: vp })
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true }, settings: { keepGoing: false } })) })
let bad = 0
for (let lv = from; lv <= to; lv++) {
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game() && !!window.hedgerow.margin2d(), null, { timeout: 60000 })
  await p.waitForTimeout(300)
  const m = await p.evaluate(() => window.hedgerow.margin2d())
  const decor = await p.evaluate(() => window.hedgerow.decor2d?.() ?? [])
  const SOLO = new Set(['pool', 'hut', 'billboard', 'tower', 'stall', 'deadtree', 'boat'])
  m.pieces.push(...decor.filter((d) => SOLO.has(d.kind)).map((d) => ({ ...d, kind: 'decor:' + d.kind })))
  const pairs = []
  for (let i = 0; i < m.pieces.length; i++)
    for (let j = i + 1; j < m.pieces.length; j++) {
      const a = m.pieces[i], c = m.pieces[j]
      const d = Math.hypot(a.x - c.x, a.y - c.y)
      if (a.kind === c.kind && d < 300) pairs.push(`${a.kind} ${Math.round(d)}`)
    }
  if (pairs.length) bad++
  console.log(`l${lv} ${m.set} ${m.pieces.length} pieces${pairs.length ? ' REPEATS: ' + pairs.join(', ') : ''}`)
}
console.log(`${bad} levels with repeats`)
await b.close()
