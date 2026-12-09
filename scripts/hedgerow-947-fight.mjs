// 947 slice 4: a weather level mid-round (rain spray, wind-bowed throws), 2D and 3D, P and D.
import { chromium } from 'playwright'
const [out, levels, base] = [process.argv[2], (process.argv[3] ?? '18,29').split(',').map(Number), process.env.SITE_URL]
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const mode of (process.env.MODES ?? '2d,3d').split(',')) for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const page = await (await browser.newContext({ viewport: vp })).newPage()
  for (const id of levels) {
    await page.goto(`${base}/hedgerow/?sandbox=1`)
    await page.evaluate((id) => { const stars = {}; for (let i = 1; i < id; i++) stars[String(i)] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [id]: true }, seen: {}, tips: { all: true } })) }, id)
    await page.goto(`${base}/hedgerow/?sandbox=1&level=${id}${mode === '2d' ? '&2d' : ''}`)
    await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    const placed = await page.evaluate(() => {
      const h = window.hedgerow, g = h.game(); let n = 0
      const kinds = ['scarecrow', 'beehive', 'scarecrow', 'beehive', 'scarecrow', 'beehive']
      // plots nearest the middle of the field first (the lane runs through it), so the towers fire in frame
      const cells = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) cells.push([c, r, Math.hypot(c - g.level.cols / 2, r - g.level.rows / 2)])
      cells.sort((a, b) => a[2] - b[2])
      for (const [c, r] of cells) { if (n >= 6) break; const res = h.place(g, kinds[n], c, r); if (res?.ok) n++ }
      h.sendWave(g, true); return n
    })
    await page.waitForTimeout(mode === '2d' ? 4000 : 12000)
    await page.getByRole('button', { name: 'Got it' }).click({ timeout: 1000 }).catch(() => {})
    await page.waitForTimeout(mode === '2d' ? 800 : 3000)
    await page.screenshot({ path: `${out}/fight-${mode}-${name}-l${id}.png` })
    console.log(mode, name, id, placed)
  }
}
await browser.close()
