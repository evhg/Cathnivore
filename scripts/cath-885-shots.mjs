// Plan item 885: the campaign atlas, fresh and after chapter 1, P and D (DARK=1 for the dark scheme), plus each
// region's mean colour (OKLab x100) from a crop of its face, so neighbouring held regions' dE can be read.
//   npx tsx scripts/build-site.ts --only=cathnivore && npx vite preview --outDir dist-site --port 4194 &
//   node scripts/cath-885-shots.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  for (const [save, completed] of [['fresh', []], ['ch1', ['fresh-meat']]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 2, colorScheme: process.env.DARK ? 'dark' : 'light' })
    const p = await ctx.newPage()
    await p.addInitScript((c) => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: c, tutorialDone: true })), completed)
    await p.goto(`${base}/cathnivore/`)
    await p.waitForTimeout(1200)
    await p.getByRole('button', { name: 'Campaign' }).click()
    if (n === 'D') await p.mouse.move(2, 2)
    await p.waitForTimeout(1800)
    await p.screenshot({ path: `${tag}-${n}-${save}.png` })
    await p.locator('.cmp-map').screenshot({ path: `${tag}-${n}-${save}-map.png` })
    const regions = await p.locator('.cmp-map [data-region]').evaluateAll((els) => els.map((e) => { const r = e.querySelector('.cmp-map-ground').getBoundingClientRect(); return { id: e.dataset.region, state: e.dataset.state, box: [r.left + r.width * 0.25, r.top + r.height * 0.25, r.width * 0.5, r.height * 0.5] } }))
    // (only the region tiles, their land and glass: labels, landmarks, pins and roads hidden)
    await p.addStyleTag({ content: '.cmp-map-svg > :not([data-region]):not(defs) { visibility: hidden !important; } .cmp-map-svg [data-region] * { transition: none !important; }' })
    await p.waitForTimeout(300)
    const mr = await p.locator('.cmp-map-svg').boundingBox()
    const shot = await p.screenshot({ path: `${tag}-${n}-${save}-probe.png`, clip: mr })
    for (const r of regions) { r.box[0] -= mr.x; r.box[1] -= mr.y }
    const q = await (await b.newContext()).newPage()
    const img = await q.evaluate(async (b64) => {
      const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = new OffscreenCanvas(bm.width, bm.height); const g = c.getContext('2d'); g.drawImage(bm, 0, 0)
      return { w: bm.width, h: bm.height, d: Array.from(g.getImageData(0, 0, bm.width, bm.height).data) }
    }, shot.toString('base64'))
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const ok = (r, g, bl) => { const [R, G, B] = [lin(r), lin(g), lin(bl)]; const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s].map((x) => x * 100) }
    const sx = img.w / mr.width
    for (const r of regions) {
      let acc = [0, 0, 0], k = 0
      for (let y = Math.round(r.box[1] * sx); y < (r.box[1] + r.box[3]) * sx; y += 2) for (let x = Math.round(r.box[0] * sx); x < (r.box[0] + r.box[2]) * sx; x += 2) { const i = (y * img.w + x) * 4; const o = ok(img.d[i], img.d[i + 1], img.d[i + 2]); acc = acc.map((a, j) => a + o[j]); k++ }
      r.lab = acc.map((a) => +(a / k).toFixed(1))
    }
    console.log(n, save, JSON.stringify(regions.map((r) => [r.id, r.state, r.lab, r.box.map(Math.round)])))
    await ctx.close()
  }
}
await b.close()
// (neighbours on the atlas, for reading dE: see CampaignMap's MAP_AXIAL)
