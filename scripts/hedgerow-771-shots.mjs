// Plan item 771: Hedgerow's 3D farmhouse and Hollowell depot at P and D (levels 1, 27, 34), into <out>/<tag>-l<n>-<P|D>.png
// plus a crop of each building; logs the farmhouse's and each depot's projected box (inside share) and the longest
// flat-white run (a row of near-white, near-grey pixels, |step| < 3 per channel) inside each box.
//   npm run build:site && npx vite preview --outDir dist-site --port 4192 &   then   node scripts/hedgerow-771-shots.mjs http://localhost:4192 <out> <tag> [levels]
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const [base, out, tag, lv = '1,27,34'] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
// Decoded in the page (no PNG library in the repo): the screenshot drawn to a canvas, each box's rows scanned.
async function whiteRuns(page, file, boxes) {
  const url = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64')
  return page.evaluate(async ({ url, boxes }) => {
    const img = new Image()
    img.src = url
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width; cv.height = img.height
    const cx = cv.getContext('2d')
    cx.drawImage(img, 0, 0)
    const W = img.width, H = img.height, d = cx.getImageData(0, 0, W, H).data
    return boxes.map(([x0, y0, x1, y1]) => {
      let best = 0, at = null
      for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
        let run = 0, prev = null
        for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
          const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]
          const white = Math.min(r, g, b) > 205 && Math.max(r, g, b) - Math.min(r, g, b) < 18
          const flat = prev && Math.abs(r - prev[0]) < 3 && Math.abs(g - prev[1]) < 3 && Math.abs(b - prev[2]) < 3
          run = white ? (flat ? run + 1 : 1) : 0
          prev = [r, g, b]
          if (run > best) { best = run; at = [x - run + 1, y] }
        }
      }
      return { run: best, at }
    })
  }, { url, boxes })
}
for (const level of lv.split(',').map(Number)) {
  for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 })).newPage()
    await p.goto(`${base}/hedgerow/?sandbox=1`)
    await p.evaluate((l) => {
      const stars = {}
      for (let i = 1; i < l; i++) stars[String(i)] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
    }, level)
    await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
    await p.waitForFunction(() => !!window.hedgerow?.depotFrames()?.length && !!window.hedgerow?.farmhouseFrame?.(), null, { timeout: 120000 })
    await p.waitForFunction(() => window.hedgerow.camSettled(), null, { timeout: 90000 }).catch(() => console.log('cam not settled'))
    await p.waitForTimeout(3000)
    const fr = await p.evaluate(() => ({ house: window.hedgerow.farmhouseFrame(), depots: window.hedgerow.depotFrames()}))
    const file = `${out}/${tag}-l${level}-${n}.png`
    await p.screenshot({ path: file })
    // The run is measured on a frame with the HTML over the field hidden (the plate's pale rule read as a 187 px run).
    const st = await p.addStyleTag({ content: '.gate-plate, .depot, .round-rosette, .banner, .cath-say, #bubble, .cath-dock, .callout { visibility: hidden !important }' })
    await p.waitForTimeout(400)
    await p.screenshot({ path: file.replace('.png', '-clean.png') })
    await st.evaluate((el) => el.remove())
    const runs = await whiteRuns(p, file.replace('.png', '-clean.png'), [fr.house.box, ...fr.depots.map((d) => d.box)])
    const clip = ([x0, y0, x1, y1]) => {
      const x = Math.max(0, x0 - 10), y = Math.max(0, y0 - 10)
      return { x, y, width: Math.min(w, x1 + 10) - x, height: Math.min(h, y1 + 10) - y }
    }
    console.log(n, 'l' + level, 'house', JSON.stringify(fr.house), 'whiteRun', runs[0])
    for (const [i, d] of fr.depots.entries()) console.log(n, 'l' + level, 'depot', i, JSON.stringify(d), 'whiteRun', runs[i + 1])
    const c = clip(fr.house.box)
    if (c.width > 4 && c.height > 4) await p.screenshot({ path: `${out}/${tag}-l${level}-${n}-house.png`, clip: c })
    const cd = clip(fr.depots[0].box)
    if (cd.width > 4 && cd.height > 4) await p.screenshot({ path: `${out}/${tag}-l${level}-${n}-depot.png`, clip: cd })
    await p.context().close()
  }
}
await b.close()
