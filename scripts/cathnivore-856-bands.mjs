// Plan item 856 probe: the phone game's bands top to bottom on a fresh quick game (390x844, 360x780).
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180/cathnivore/'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })
  await p.goto(`${base}?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
  const r = await p.evaluate(() => {
    const out = []
    const g = document.querySelector('.game')
    const walk = (el, d) => { for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height > 8 && r.width > 100) out.push(`${'  '.repeat(d)}${c.tagName.toLowerCase()}.${[...c.classList].slice(0, 3).join('.')} y${Math.round(r.top)}-${Math.round(r.bottom)} h${Math.round(r.height)}`); if (d < 2) walk(c, d + 1) } }
    walk(g, 0)
    const s = document.querySelector('svg.map'); const sb = s.getBoundingClientRect(); let bb = null; try { const g = s.getBBox(); const vb = s.viewBox.baseVal; const k = Math.min(sb.width / vb.width, sb.height / vb.height); bb = [Math.round(g.width * k), Math.round(g.height * k), Math.round(sb.width), Math.round(sb.height)] } catch {}
    out.push('board drawn w,h / svg w,h: ' + JSON.stringify(bb))
    const m = document.querySelector('.map-wrap')?.getBoundingClientRect()
    return { out, map: m && [Math.round(m.top), Math.round(m.bottom), Math.round(m.height / innerHeight * 100)] }
  })
  console.log(w, h, 'map', r.map); console.log(r.out.join('\n'))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/game-${w}.png` })
  await p.close()
}
await b.close()
