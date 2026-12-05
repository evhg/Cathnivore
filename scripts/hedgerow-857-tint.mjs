// Plan item 857: read the instanced lorry's per-instance colour before and after its hp falls (3D).
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${base}/hedgerow/?sandbox=1`)
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3])), seenBefore: { 27: true }, seen: {}, tips: { all: true } })))
await p.goto(`${base}/hedgerow/?sandbox=1&level=27`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90_000 })
await p.evaluate(() => { window.hedgerow.spawn('lorry', 4); window.hedgerow.freeze() })
const read = () => p.evaluate(() => {
  const r = window.hedgerow.renderer?.() ?? window.hedgerow.renderer
  const out = []
  const scene = r?.scene ?? r?.dynamic?.parent
  ;(r?.dynamic ?? scene)?.traverse?.((o) => { if (o.isInstancedMesh && o.count && o.name.startsWith('rungs:')) out.push([o.name, o.count, o.instanceColor ? Array.from(o.instanceColor.array.slice(0, 3)).map((v) => v.toFixed(2)) : null, o.instanceColor?.version, o.material.type]) })
  const gl = r.renderer.getContext()
  const progs = (r.renderer.info.programs ?? []).filter((q) => q.cacheKey.includes('rung-gloss')).map((q) => { const sh = gl.getAttachedShaders(q.program); return { inst: sh.map((x) => gl.getShaderSource(x)).join('').includes('USE_INSTANCING_COLOR'), key: q.cacheKey.slice(0, 80) } })
  return { progs, out }
})
await p.waitForTimeout(4000)
console.log(JSON.stringify(await read()))
await p.evaluate(() => { const e = window.hedgerow.game().enemies[0]; e.hp = 0.2 })
await p.waitForTimeout(4000)
console.log(JSON.stringify(await read()))
const S = process.env.OUT
if (S) {
  await p.screenshot({ path: `${S}/tint-a.png` })
  await p.evaluate(() => { const r = window.hedgerow.renderer(); r.dynamic.traverse((o) => { if (o.name === 'rungs:lorry' || o.name === 'outlines:lorry') o.visible = false }) ; const v = new r.camera.position.constructor(); const out = []; r.dynamic.traverse((o) => { if (o.name === 'rungs:lorry') { const m = new r.camera.matrixWorld.constructor(); o.getMatrixAt(0, m); v.setFromMatrixPosition(m).project(r.camera); out.push([v.x, v.y]) } }); console.log(JSON.stringify(out)); window.__pos = out })
  await p.waitForTimeout(4000)
  await p.screenshot({ path: `${S}/tint-b.png` })
  console.log('ndc', JSON.stringify(await p.evaluate(() => window.__pos)))
}
await b.close()
