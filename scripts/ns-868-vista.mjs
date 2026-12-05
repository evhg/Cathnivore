// Item 868: from the market's arrival pose, how much of the frame the far office front covers, and the luminance of
// its box against the NOODLE BAR blade's. VP=P|D, RS (render scale, default 0.5 at P, 1 at D), OUT (png path).
import { chromium } from '@playwright/test'
const vp = process.env.VP ?? 'P'
const size = vp === 'P' ? { width: 844, height: 390 } : { width: 1440, height: 900 }
const rs = process.env.RS ?? (vp === 'P' ? '0.5' : '')
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const ctx = await b.newContext({ viewport: size, deviceScaleFactor: vp === 'P' ? 2 : 1, ...(vp === 'P' ? { hasTouch: true, isMobile: true } : {}) })
await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), vp === 'D' ? 'high' : 'phone')
const p = await ctx.newPage()
await p.goto(`http://localhost:${process.env.PORT ?? 4186}/nightshift/?play&class=ghost${rs ? '&rs=' + rs : ''}`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
// TP=x,z,yaw moves the player (a close look at the front; the measures are for the arrival pose only).
if (process.env.TP) await p.evaluate((t) => { const c = window.cathode; c.player.pos.x = t[0]; c.player.pos.z = t[1]; c.player.yaw = t[2] ?? 0; c.player.pitch = t[3] ?? 0 }, process.env.TP.split(',').map(Number))
await p.waitForTimeout(4000)
const out = process.env.OUT ?? `/tmp/claude-0/s868/vista-${vp}.png`
await p.screenshot({ path: out })
const res = await p.evaluate(() => {
  const s = window.cathode; const w = s.world ?? s.render?.world ?? s.r
  const cam = w?.camera
  if (!cam) return { keys: Object.keys(s) }
  const r = w.renderer.domElement.getBoundingClientRect()
  const V = cam.position.constructor
  const box = (mn, mx) => {
    let l = 1e9, rr = -1e9, t = 1e9, bo = -1e9
    for (const x of [mn[0], mx[0]]) for (const y of [mn[1], mx[1]]) for (const z of [mn[2], mx[2]]) {
      const q = new V(x, y, z).project(cam)
      const X = r.left + (q.x + 1) / 2 * r.width, Y = r.top + (1 - q.y) / 2 * r.height
      l = Math.min(l, X); rr = Math.max(rr, X); t = Math.min(t, Y); bo = Math.max(bo, Y)
    }
    const cl = Math.max(l, 0), cr = Math.min(rr, r.width), ct = Math.max(t, 0), cb = Math.min(bo, r.height)
    return { px: [l, rr, t, bo].map(Math.round), frac: Math.max(0, cr - cl) * Math.max(0, cb - ct) / (r.width * r.height), mid: (l + rr) / 2 / r.width }
  }
  const o = { min: [2, 0, -68], max: [9, 15.6, -67.4] }
  return { cam: [cam.position.x, cam.position.y, cam.position.z].map((v) => +v.toFixed(2)), fov: cam.fov, aspect: cam.aspect, w: r.width, h: r.height, office: o ? box(o.min, o.max) : null, southRoad: box([-6.5, 0, -68], [9, 16, -68]) }
})
// Mean luminance (Rec. 709, sRGB-decoded) of the office's box and of the NOODLE BAR plate's box (NOODLE=l,r,t,b CSS px).
const png = await p.screenshot()
const noodle = (process.env.NOODLE ?? (vp === 'P' ? '250,348,122,143' : '0,0,0,0')).split(',').map(Number)
const lum = await p.evaluate(async ([b64, boxes, dsf]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
  const g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return boxes.map(([l, r, t, b]) => {
    const x = Math.max(0, Math.round(l * dsf)), y = Math.max(0, Math.round(t * dsf)), w = Math.max(1, Math.round((r - l) * dsf)), h = Math.max(1, Math.round((b - t) * dsf))
    const d = g.getImageData(x, y, w, h).data; let s = 0
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
    return +(s / (d.length / 4)).toFixed(4)
  })
}, [png.toString('base64'), [res.office.px, noodle], vp === 'P' ? 2 : 1])
res.lum = { office: lum[0], noodle: lum[1] }
console.log(JSON.stringify(res))
await b.close()
