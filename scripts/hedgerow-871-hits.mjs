// Plan item 871: the busy lane with hit effects under the vehicles. Shots P and D, 2D, a sandbox level and round with
// a row of towers by the lane. Usage: dist-site preview on :4175; OUT=<dir> TAG=a LEVEL=34 WAVE=17 node scripts/hedgerow-871-hits.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = process.env.OUT ?? 'e2e/screenshots/h871', tag = process.env.TAG ?? 'now', level = +(process.env.LEVEL ?? 34), wave = +(process.env.WAVE ?? 17)
const base = process.env.BASE ?? 'http://localhost:4175'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [name, o] of Object.entries({ P: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } })) {
  const p = await (await b.newContext(o)).newPage()
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.goto(base + '/hedgerow/?sandbox=1&2d')
  await p.evaluate((lv) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])), seenBefore: { [lv]: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), level)
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.evaluate((w) => {
    const h = window.hedgerow, g = h.game()
    // towers on every free cell beside the path, so hits land all along it
    const kinds = ['scarecrow', 'beehive', 'sprinkler']
    let n = 0
    for (const [c, r] of g.level.path ?? []) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (n > 14) break; try { if (h.place(g, kinds[n % 3], c + dx, r + dy).ok) n++ } catch {} }
    g.wave = w; h.sendWave(g, true)
  }, wave)
  await p.waitForTimeout(+(process.env.WAIT ?? 6000))
  await p.screenshot({ path: `${out}/${tag}-l${level}-${name}.png` })
  await p.context().close()
}
await b.close()
