// Plan item 947 probe: shoot weather levels in 2D (and 3D with MODE=3d), with and without weather, P and D;
// prints data-weather, the drawn particles and the lane's mean luma.
// Usage: node scripts/hedgerow-947-weather.mjs <outdir> [levels]   (SITE_URL, default http://localhost:4191)
import { chromium } from 'playwright'
const out = process.argv[2] ?? '.'
const levels = (process.argv[3] ?? '18,29,39').split(',').map(Number)
const base = process.env.SITE_URL ?? 'http://localhost:4191'
const mode = process.env.MODE ?? '2d'
const reduced = !!process.env.REDUCED
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined })
for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  for (const id of levels) {
    for (const off of [false, true]) {
      await page.goto(`${base}/hedgerow/?sandbox=1`)
      await page.evaluate((id) => {
        const stars = {}
        for (let i = 1; i < id; i++) stars[String(i)] = 3
        localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [id]: true }, seen: {}, tips: { all: true } }))
      }, id)
      await page.goto(`${base}/hedgerow/?sandbox=1&level=${id}${mode === '2d' ? '&2d' : ''}${off ? '&noweather' : ''}`)
      await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
      await page.waitForTimeout(mode === '2d' ? 1500 : 6000)
      const info = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        return { weather: c?.dataset.weather, parts: c?.dataset.weatherParts }
      })
      const file = `${out}/${mode}-${name}-l${id}${off ? '-off' : ''}${reduced ? '-rm' : ''}.png`
      await page.screenshot({ path: file })
      console.log(file, JSON.stringify(info))
    }
  }
  await ctx.close()
}
await browser.close()
