// Plan item 881: the Ghost's kit on the class pick. Shoots the pick at VW x VH (1440x900), optionally tagging the
// Ghost kit's meshes emissive (TAG=1: sling red, scarf green, back rifle blue) to see what draws where. OUT, BASE, CLS.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.'
const vw = Number(process.env.VW ?? 1440), vh = Number(process.env.VH ?? 900)
const phone = vw < 600, cls = process.env.CLS ?? 'ghost', name = process.env.NAME ?? `${cls}-${vw}`
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 })
await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), phone ? 'phone' : 'high')
await p.goto(`${base}/nightshift/?play${phone ? '&rs=0.5' : ''}`)
await p.waitForFunction(() => window.cathodeFront?.scene()?.figurePose()?.kind === 'ghost', null, { timeout: 200000 })
if (cls !== 'ghost') await p.locator(`${phone ? '.cp-dot' : '.cp-opt'}[data-cls=${cls}]`).click()
await p.waitForFunction((c) => { const s = window.cathodeFront.scene(); const f = s.figurePose(); return f.kind === c && f.w === 1 && s.vignette === null }, cls, { timeout: 150000 }).catch(() => console.log('not settled'))
await p.waitForTimeout(4000)
const info = await p.evaluate((tag) => {
  const s = window.cathodeFront.scene(); const g = s.cath.group; const kit = []
  g.traverse((o) => { if (o.name && o.name.startsWith('kit-')) kit.push(o.name + ':' + o.children.map((c) => (c.name || c.type) + (c.visible ? '' : '(h)')).join(',')) })
  if (tag) {
    const k = g.getObjectByName('kit-ghost')
    const cols = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00]
    k?.children.forEach((c, i) => c.traverse((m) => { if (m.material) { m.material = m.material.clone(); m.material.emissive?.setHex(cols[i % 4]); m.material.emissiveIntensity = 2 } }))
  }
  const props = s.setPropBoxes().filter((b) => b.name === 'rifle-case'); const fb = s.figureBox(true)
  return { pose: { strap: s.figurePose().strap }, box: fb, props, gapRack: props.length ? Math.round(fb.left - props[0].right) : null }
}, !!process.env.TAG)
console.log(JSON.stringify(info.gapRack), JSON.stringify(info))
await p.waitForTimeout(2500)
await p.screenshot({ path: `${out}/${name}${process.env.TAG ? '-tag' : ''}.png` })
await b.close()
