// Plan item 824: the 3D field's crop patchwork at P and D on levels 27 and 34, at the start (seedlings) and with
// PAID rounds paid (mid-level growth). OUT=dir PORT=4191 node scripts/hedgerow-824-shots.mjs <tag>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const tag = process.argv[2] ?? 'after', out = process.env.OUT ?? 'e2e/screenshots/h824'
const port = process.env.PORT ?? '4175'
const paids = (process.env.PAID ?? '0,8').split(',').map(Number)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const lvl of (process.env.LEVELS ?? '27,34').split(',').map(Number))
  for (const [s, o] of [['D', { viewport: { width: 1440, height: 900 } }], ['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]]) {
    const ctx = await b.newContext(o); const p = await ctx.newPage()
    await p.goto(`http://localhost:${port}/hedgerow/?sandbox=1`)
    await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: l - 1 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: { all: true } })), lvl)
    await p.goto(`http://localhost:${port}/hedgerow/?sandbox=1&level=${lvl}${process.env.QUERY ?? ""}`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
    for (const paid of paids) {
      await p.evaluate((n) => { window.hedgerow.game().paid = n }, paid)
      await p.waitForTimeout(8000)
      const info = await p.evaluate(() => { const c = document.querySelector('canvas[data-crop-sig]'); return { crops: c?.dataset.crops, sig: c?.dataset.cropSig } })
      console.log(lvl, s, paid, JSON.stringify(info))
      await p.screenshot({ path: `${out}/${tag}-l${lvl}-${s}-paid${paid}.png` })
    }
    await ctx.close()
  }
await b.close()
