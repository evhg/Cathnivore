// Plan item 809: do the street's people carry head detail at about 12 m? A market frame at 1440x900 (desktop tier, or
// the phone tier at 844x390 with QUALITY=phone), the whole frame plus a 3x crop of every person 9-16 m from Cath
// (head and shoulders, or the whole figure with BODY=1; DMIN/DMAX set the range) on a contact sheet (<shot>-heads.png).
//   npm run build:site && npx vite preview --outDir dist-site --port 4186 &  then  node scripts/cathode-809-heads.mjs [tag]
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const tag = process.argv[2] ?? 'after'
const out = process.env.OUT ?? 'e2e/screenshots/ns809'
const phone = process.env.QUALITY === 'phone'
const vp = phone ? { width: 844, height: 390 } : { width: 1440, height: 900 }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 })
await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', ...(q ? { quality: q } : {}) })), process.env.QUALITY ?? null)
const p = await ctx.newPage()
await p.goto(`http://localhost:${process.env.PORT ?? 4186}/nightshift/?play&class=gunslinger&district=${process.env.DISTRICT ?? 'market'}&hud=0`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) > 5, null, { timeout: 240000 })
await p.waitForTimeout(Number(process.env.T ?? 6000))
const people = await p.evaluate(([dmin, dmax, body]) => {
  const c = window.cathode, cam = c.world.camera, W = innerWidth, H = innerHeight
  const r = []
  for (const s of c.world.street?.snapshot() ?? []) {
    const d = Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z)
    if (d < dmin || d > dmax || s.mood === 'gone') continue
    const P = (y) => cam.position.clone().set(s.x, s.y + y, s.z).project(cam)
    const top = P(2.0), sh = P(body ? -0.05 : 1.25), mid = P(1.6)
    if (mid.z >= 1 || Math.abs(mid.x) > 0.97 || Math.abs(mid.y) > 0.97) continue
    const y0 = (1 - top.y) / 2 * H, y1 = (1 - sh.y) / 2 * H, x = (mid.x + 1) / 2 * W, h = y1 - y0
    const chest = P(1.15), o = c.world.scene.getObjectByName('streetlife').material.color.clone()
    c.world.debug.volume.sample(cam.position.clone().set(s.x, s.y + 1.2, s.z), o)
    r.push({ d: Math.round(d * 10) / 10, role: s.role, light: +(0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b).toFixed(3), chest: [Math.round((chest.x + 1) / 2 * W), Math.round((1 - chest.y) / 2 * H)], box: [Math.max(0, Math.round(x - h * (body ? 0.35 : 0.7))), Math.max(0, Math.round(y0)), Math.round(h * (body ? 0.7 : 1.4)), Math.round(h)] })
  }
  return r.sort((a, b) => a.d - b.d).slice(0, 12)
}, [Number(process.env.DMIN ?? 9), Number(process.env.DMAX ?? 16), !!process.env.BODY])
const file = `${out}/${tag}-${phone ? 'L' : 'D'}.png`
const buf = await p.screenshot({ path: file, timeout: 240000 })
writeFileSync(file.replace('.png', '.json'), JSON.stringify(people))
const sheet = await p.evaluate(async ({ b64, people }) => {
  const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
  const ok = people.filter((q) => q.box[2] > 4 && q.box[0] + q.box[2] <= img.width && q.box[1] + q.box[3] <= img.height)
  const k = Math.min(3, 600 / Math.max(1, ...ok.map((q) => q.box[3])))
  const W = ok.reduce((n, q) => n + q.box[2] * k + 6, 0), H = Math.max(1, ...ok.map((q) => q.box[3] * k))
  const cv = new OffscreenCanvas(Math.max(1, W), H), g = cv.getContext('2d')
  g.imageSmoothingEnabled = false
  g.fillStyle = '#222'
  g.fillRect(0, 0, cv.width, H)
  let x = 0
  for (const q of ok) {
    const [bx, by, bw, bh] = q.box
    g.drawImage(img, bx, by, bw, bh, x, 0, bw * k, bh * k)
    x += bw * k + 6
  }
  const blob = await cv.convertToBlob({ type: 'image/png' })
  const u8 = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  // Each person's coat at the chest: mean HSL saturation and lightness of a 5x7 patch.
  const g2 = new OffscreenCanvas(img.width, img.height).getContext('2d')
  g2.drawImage(img, 0, 0)
  const coat = people.map((q) => {
    const [cx, cy] = q.chest
    if (cx < 3 || cy < 4 || cx > img.width - 3 || cy > img.height - 4) return null
    const d = g2.getImageData(cx - 2, cy - 3, 5, 7).data
    let S = 0, L = 0
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, gg = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), l = (mx + mn) / 2
      L += l
      S += mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1))
    }
    return [+(S / 35).toFixed(2), +(L / 35).toFixed(2)]
  })
  return { png: btoa(s), coat }
}, { b64: buf.toString('base64'), people })
writeFileSync(file.replace('.png', '-heads.png'), Buffer.from(sheet.png, 'base64'))
people.forEach((q, i) => console.log(tag, q.d, q.role, 'light', q.light, 'coat S/L', JSON.stringify(sheet.coat[i])))
const lit = sheet.coat.filter((c, i) => c && people[i].light > 0.25)
if (lit.length) console.log(tag, 'lit coats (light > 0.25):', lit.length, 'mean S', (lit.reduce((n, c) => n + c[0], 0) / lit.length).toFixed(3), 'mean L', (lit.reduce((n, c) => n + c[1], 0) / lit.length).toFixed(3))
await b.close()
