// Plan item 844: level shots at P and D, 2D and 3D, at the home view. OUT=dir TAG=name [LEVELS=27,34]
import { chromium } from 'playwright'
const base = process.env.URL ?? 'http://localhost:4175'
const out = process.env.OUT ?? '.'
const tag = process.env.TAG ?? 'a'
const levels = (process.env.LEVELS ?? '27,34').split(',').map(Number)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [vn, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]])
  for (const mode of ['2d', '3d'])
    for (const l of levels) {
      const page = await browser.newPage({ viewport: vp })
      const q = mode === '2d' ? '&2d' : ''
      await page.goto(`${base}/hedgerow/?sandbox=1${q}`)
      await page.evaluate((l) => {
        const stars = {}
        for (let i = 1; i < l; i++) stars[String(i)] = 3
        localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
      }, l)
      await page.goto(`${base}/hedgerow/?sandbox=1${q}&level=${l}`)
      await page.waitForFunction(() => !!window.hedgerow?.fit?.() || !!window.hedgerow?.game?.(), null, { timeout: 90000 })
      await page.waitForTimeout(mode === '3d' ? 8000 : 1500)
      const f = await page.evaluate(() => window.hedgerow.fit?.() ?? null)
      console.log(vn, mode, l, JSON.stringify(f))
      await page.screenshot({ path: `${out}/${tag}-l${l}-${mode}-${vn}.png`, timeout: 60000 })
      await page.close()
    }
await browser.close()
