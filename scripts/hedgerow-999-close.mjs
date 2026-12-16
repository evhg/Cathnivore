// Plan item 999 probe: Hedgerow's 3D fleet close up: level 27 in 3D (sandbox), a lorry, a same-day van, a reefer and
// a quadcopter spawned on the lane, the camera zoomed in; D 1440x900. To judge the models, not the round's framing.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
// VP=390x844 for the phone (at 2x), ZOOM to change the camera's zoom.
const [vw, vh] = (process.env.VP ?? '1440x900').split('x').map(Number)
const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: vw < 600 ? 2 : 1 })
await p.goto(`${base}/hedgerow/?sandbox=1`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { 27: true }, seen: {}, tips: { all: true } })))
await p.goto(`${base}/hedgerow/?sandbox=1&level=27`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 120000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.waitForFunction(() => window.hedgerow.camSettled?.() ?? true, null, { timeout: 60000 }).catch(() => {})
// KINDS='[["steel",6],...]' spawns other rungs.
const kinds = JSON.parse(process.env.KINDS ?? 'null') ?? [['lorry', 6], ['sprinter', 7.2], ['artic', 8.6], ['quad', 10]]
const zoom = Number(process.env.ZOOM ?? 2.6)
await p.evaluate(([kinds, zoom]) => { const h = window.hedgerow; for (const [k, d] of kinds) h.spawn(k, d); h.freeze?.(); const r = h.renderer(); r.zoomBy?.(zoom) }, [kinds, zoom])
await p.waitForTimeout(9000)
await p.screenshot({ path: process.argv[2], timeout: 120000 })
await b.close()
