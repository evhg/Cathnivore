// Plan item 871: a slowed queue in 3D, every vehicle on the field held slowed each frame, so the bramble tangles round
// their wheels can be judged against the vehicles they hold. Usage: dist-site preview (BASE, default :4175);
// LEVEL=27 ROUND=15 SIZE=D OUT=<dir> node scripts/hedgerow-871-bramble.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/h871b'
mkdirSync(out, { recursive: true })
const level = +(process.env.LEVEL ?? 27), round = +(process.env.ROUND ?? 15), size = process.env.SIZE ?? 'D'
const SZ = { P: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, D: { viewport: { width: 1440, height: 900 } } }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext(SZ[size])).newPage()
await p.goto(`${base}/hedgerow/?sandbox=1`)
await p.evaluate((lv) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])), seenBefore: { [lv]: true }, seen: {}, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), level)
await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate((r) => {
  const h = window.hedgerow, g = h.game()
  g.wave = r - 1
  h.sendWave(g, true)
  // (the engine sets slowed every step: a getter pins it)
  const hold = () => { for (const e of h.game().enemies) if (!Object.getOwnPropertyDescriptor(e, 'slowed')?.get) Object.defineProperty(e, 'slowed', { get: () => true, set: () => {}, configurable: true }); requestAnimationFrame(hold) }
  hold()
}, round)
for (let i = 0; i < 3; i++) {
  await p.waitForTimeout(6000)
  console.log('tangles', await p.evaluate(() => window.hedgerow.renderer().brambles?.count), 'slowed', await p.evaluate(() => window.hedgerow.game().enemies.filter((e) => e.slowed).length))
  await p.screenshot({ path: `${out}/l${level}-${size}-${i}.png` })
}
await b.close()
