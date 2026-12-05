// Item 868: what the arrival camera's rays to points on the far office front hit first (mesh, material, distance).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
const p = await ctx.newPage()
await p.goto(`http://localhost:4186/nightshift/?play&class=ghost&rs=0.5`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
const pts = JSON.parse(process.env.PTS ?? '[[-1.5,8,-67.4],[-1.5,11,-67.4],[-1.5,14,-67.4],[-1.5,17,-67.4],[-1.5,24,-67.4]]')
console.log(JSON.stringify(await p.evaluate((pts) => {
  const w = window.cathode.world; const cam = w.camera; const V = cam.position.constructor
  const o = cam.position.clone(); const out = []
  const meshes = []; w.scene.traverse((m) => { if (m.isMesh && m.geometry?.attributes?.position) { let v = true; for (let q = m; q; q = q.parent) if (!q.visible) v = false; if (v) meshes.push(m) } })
  for (const pt of pts) {
    const t = new V(...pt); const d = t.clone().sub(o); const L = d.length(); d.normalize()
    const hits = []
    for (const m of meshes) {
      if (m.isInstancedMesh || m.isSkinnedMesh) continue
      const pos = m.geometry.attributes.position; const idx = m.geometry.index; const n = idx ? idx.count : pos.count
      const a = new V(), bb = new V(), c = new V(), e1 = new V(), e2 = new V(), pv = new V(), tv = new V(), qv = new V()
      let best = 1e9
      for (let i = 0; i < n; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2
        a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); bb.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld)
        e1.subVectors(bb, a); e2.subVectors(c, a); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue
        tv.subVectors(o, a); const u = tv.dot(pv) / det; if (u < 0 || u > 1) continue
        qv.crossVectors(tv, e1); const vv = d.dot(qv) / det; if (vv < 0 || u + vv > 1) continue
        const tt = e2.dot(qv) / det; if (tt > 0.3 && tt < best) best = tt
      }
      if (best < L + 1) hits.push({ n: (m.name || m.parent?.name || '?') + '/' + (m.material?.name || m.material?.type), t: +best.toFixed(1) })
    }
    hits.sort((x, y) => x.t - y.t); out.push({ pt, L: +L.toFixed(1), hits: hits.slice(0, 5) })
  }
  return out
}, pts), null, 1))
await b.close()
