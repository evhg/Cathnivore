// Plan item 990 probe: on a phone (390x844) the kit-up's propped gun against the street behind it. Two shots of the
// gun's box, the gun shown and hidden: pixels that change by more than 12% luminance are the gun; their mean luminance
// shown against the same pixels hidden (the street) gives the contrast ratio. Classes by the page tabs.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/nightshift/?play`)
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(12000)
const out = []
for (const cls of (process.env.CLASSES ?? 'ghost').split(',')) {
  await p.evaluate((c) => document.querySelector(`.cp-dot[data-cls="${c}"]`)?.click(), cls)
  await p.waitForTimeout(5000)
  const box = await p.locator('.cp-case.is-lit').boundingBox().catch(() => null)
  if (!box) { out.push({ cls, none: true }); continue }
  const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.min(390 - Math.max(0, box.x), box.width), height: box.height }
  const shown = (await p.screenshot({ clip })).toString('base64')
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-${cls}.png`, clip })
  await p.addStyleTag({ content: '.cp-case.is-lit .cp-gun, .cp-case.is-lit::after { visibility: hidden !important; }' })
  await p.waitForTimeout(300)
  const hidden = (await p.screenshot({ clip })).toString('base64')
  await p.evaluate(() => document.querySelectorAll('style').forEach((s) => s.textContent.includes('.cp-case.is-lit .cp-gun, .cp-case.is-lit::after') && s.remove()))
  out.push(await p.evaluate(async ([a, h, cls, EDGE]) => {
    const px = async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }); const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data }
    const A = await px(a), H = await px(h)
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const L = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
    let gs = 0, bs = 0, n = 0
    for (let i = 0; i < A.length; i += 4) { const la = L(A, i), lh = L(H, i); if (Math.abs(la - lh) > Number(EDGE) * Math.max(la, lh, 0.02)) { gs += la; bs += lh; n++ } }
    const G = gs / n, B = bs / n
    return { cls, gun: +G.toFixed(4), street: +B.toFixed(4), ratio: +((Math.max(G, B) + 0.05) / (Math.min(G, B) + 0.05)).toFixed(2), px: n }
  }, [shown, hidden, cls, process.env.EDGE ?? 0.12]))
}
console.log(JSON.stringify(out))
await b.close()
