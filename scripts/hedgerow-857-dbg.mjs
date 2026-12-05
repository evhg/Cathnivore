// Plan item 857: one lorry spawned and the sim frozen, shot fresh and at 20% (MODE=2d|3d). node ... outDir
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.argv[2] ?? '.'
const mode = process.env.MODE ?? '3d'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const [vw, vh] = (process.env.VP ?? '1440x900').split('x').map(Number)
const lv = Number(process.env.LEVEL ?? 27)
const tag = `${mode}-l${lv}-${vw}`
const p = await b.newPage({ viewport: { width: vw, height: vh } })
const q = `sandbox=1${mode === '2d' ? '&2d' : ''}`
await p.goto(`${base}/hedgerow/?${q}&lv=${lv}`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { [new URL(location.href).searchParams.get('lv') ?? 27]: true }, seen: {}, tips: { all: true } })))
await p.goto(`${base}/hedgerow/?${q}&level=${lv}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90_000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate((d) => { window.hedgerow.spawn('lorry', d); window.hedgerow.freeze() }, Number(process.env.D ?? 10))
await p.waitForTimeout(4000)
console.log(JSON.stringify(await p.locator('#canvas').boundingBox()), JSON.stringify(await p.evaluate((m) => ({ e: window.hedgerow.game().enemies.map((e) => [e.kind, e.dist, e.hp]), box: m === '2d' ? window.hedgerow.field2d()?.vehicles : window.hedgerow.vehicleBoxes() }), mode)))
await p.screenshot({ path: `${out}/${tag}-fresh.png` })
await p.evaluate(() => { const e = window.hedgerow.game().enemies[0]; e.maxHp = e.maxHp ?? e.hp; e.hp = e.maxHp * 0.2 })
await p.waitForTimeout(4000)
await p.screenshot({ path: `${out}/${tag}-worn.png` })
console.log('wear', JSON.stringify(await p.evaluate(() => window.hedgerow.wearStages?.())), JSON.stringify(await p.evaluate(() => window.hedgerow.game().enemies.map((e) => [e.hp, e.maxHp]))))
await b.close()
