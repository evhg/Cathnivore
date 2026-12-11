// Plan item 982 probe: a lorry held in l34's ford in ?2d (D), the crop round it, to see its wake.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { 34: true }, seen: {}, tips: { all: true } })))
await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=34`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => { const h = window.hedgerow; const f = h.game().level.fords[0]; h.spawn('lorry', (f.from + f.to) / 2); h.spawn('van', f.from + 0.6) })
await p.waitForTimeout(600)
const box = await p.evaluate(() => window.hedgerow.field2d()?.vehicles?.[0] ?? null)
const c = await p.locator('#canvas').boundingBox()
console.log(JSON.stringify(box))
if (box) await p.screenshot({ path: process.argv[2], clip: { x: c.x + box.x - 120, y: c.y + box.y - 120, width: box.w + 240, height: box.h + 240 } })
await b.close()
