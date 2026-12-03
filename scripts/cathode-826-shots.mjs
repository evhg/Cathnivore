// Plan item 826: the class pick as a player sees it (UI up), per class at D and P, plus the set-only frame.
//   npm run build:site && npx vite preview --outDir dist-site --port 4186 &
//   PLAYWRIGHT_CHROMIUM_PATH=... CLASSES=ghost,fixer node scripts/cathode-826-shots.mjs <outdir>
import { chromium } from '@playwright/test'
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const out = process.argv[2] ?? '.'
const VP = { P: [390, 844, 'phone', 2], D: [1440, 900, 'high', 1] }
const classes = (process.env.CLASSES ?? 'ghost,fixer').split(',')
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
await Promise.all((process.env.VPS ?? 'D,P').split(',').map(async (s) => {
  const [w, h, q, dpr] = VP[s]
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: s !== 'D' })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  for (const cls of classes) {
    const p = await ctx.newPage()
    await p.goto(`${base}?front=classpick&shot&t=8&quality=${q}&class=${cls}`, { timeout: 180_000 })
    await p.waitForFunction(() => window.cathodeFront?.ready, null, { timeout: 400_000 })
    await p.evaluate(() => window.cathodeFront.scene().setTime(8))
    await p.waitForTimeout(3000)
    await p.screenshot({ path: `${out}/pick-${s}-${cls}.png`, timeout: 300_000 })
    await p.close()
  }
}))
await b.close()
