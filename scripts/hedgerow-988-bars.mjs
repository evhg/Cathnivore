// Plan item 988 probe: a ?2d sandbox level's health bars as drawn (front vehicles marked) and its vehicles' hp/max.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const level = process.argv[2] ?? '34'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, tips: { all: true } })), level)
await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => window.hedgerow.sendWave?.(window.hedgerow.game()))
await p.waitForTimeout(9000)
console.log(JSON.stringify(await p.evaluate(() => ({
  bars: window.hedgerow.field2d()?.bars,
  en: window.hedgerow.game().enemies.slice(0, 8).map((e) => [e.kind, e.hp, e.maxHp, Math.round(e.dist * 10) / 10, e.lane ?? 0]),
}))))
await p.screenshot({ path: process.argv[3] ?? '/tmp/claude-0/s/309085559823/scratchpad/bars.png' })
await b.close()
