// Plan item 990 probe: at D, the kit-up's gun photo against its mat: mean relative luminance of the gun's pixels (the
// reel frame's own alpha) and of the mat's, and their contrast ratio. Also saves a crop.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/nightshift/?play`)
await p.waitForFunction(() => document.querySelector('.cp-case.is-lit .cp-gun'), null, { timeout: 120000 })
await p.waitForTimeout(3000)
const out = []
for (const key of (process.env.KEYS ?? '1').split('')) {
  await p.keyboard.press(key)
  await p.waitForTimeout(4000)
  await p.waitForFunction(() => document.querySelector('.cp-case.is-lit .cp-gun'), null, { timeout: 60000 }).catch(() => {})
const box = await p.locator('.cp-case.is-lit').boundingBox()
const png = (await p.screenshot({ clip: box })).toString('base64')
if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-${key}.png`, clip: box })
out.push(await p.evaluate(async (png) => {
  const img = document.querySelector('.cp-case.is-lit .cp-gun')
  const r = img.getBoundingClientRect(); const a = img.closest('.cp-case').getBoundingClientRect()
  const shot = new Image(); shot.src = `data:image/png;base64,${png}`; await shot.decode()
  const W = shot.width, H = shot.height
  const c1 = Object.assign(document.createElement('canvas'), { width: W, height: H }); const g1 = c1.getContext('2d'); g1.drawImage(shot, 0, 0)
  const s = g1.getImageData(0, 0, W, H).data
  const c2 = Object.assign(document.createElement('canvas'), { width: W, height: H }); const g2 = c2.getContext('2d')
  // the frame as drawn (object-fit contain/cover approximated by fitting it to the img box)
  const nw = img.naturalWidth, nh = img.naturalHeight, k = getComputedStyle(img).objectFit === 'contain' ? Math.min(r.width / nw, r.height / nh) : Math.max(r.width / nw, r.height / nh)
  g2.drawImage(img, r.left - a.left + (r.width - nw * k) / 2, r.top - a.top + (r.height - nh * k) / 2, nw * k, nh * k)
  const m = g2.getImageData(0, 0, W, H).data
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  let gs = 0, gn = 0, bs = 0, bn = 0
  for (let i = 0; i < s.length; i += 4) {
    const L = 0.2126 * lin(s[i]) + 0.7152 * lin(s[i + 1]) + 0.0722 * lin(s[i + 2])
    if (m[i + 3] > 200) { gs += L; gn++ } else if (m[i + 3] < 10) { bs += L; bn++ }
  }
  const G = gs / gn, B = bs / bn
  return { cls: document.querySelector('canvas')?.dataset.class, gun: +G.toFixed(4), mat: +B.toFixed(4), ratio: +((Math.max(G, B) + 0.05) / (Math.min(G, B) + 0.05)).toFixed(2), gunPx: gn, matPx: bn }
}, png))
}
console.log(JSON.stringify(out))
await b.close()
