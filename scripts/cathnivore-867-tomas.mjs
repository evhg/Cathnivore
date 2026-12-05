// Plan item 867 line 4 probe: the right-hand stall figure (Tomas by default) against the stall's right post at D.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800], [1280, 720], [1920, 1080], [1100, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto('http://localhost:4180/?e2eHandFan=1'); await p.waitForTimeout(1000)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(1200)
  const r = await p.evaluate(() => {
    const fig = document.querySelector('.stall-pair-fig[data-side="right"] svg')?.getBoundingClientRect()
    const stand = document.querySelector('.setup-cath-stand')?.getBoundingClientRect()
    const clip = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.overflow !== 'visible' || s.clipPath !== 'none') return [e.className, Math.round(e.getBoundingClientRect().right)] } return null }
    const f = document.querySelector('.stall-pair-fig[data-side="right"] svg')
    return { fig: fig && [Math.round(fig.left), Math.round(fig.right), Math.round(fig.top)], stand: stand && [Math.round(stand.left), Math.round(stand.right)], clip: f && clip(f), vw: innerWidth }
  })
  console.log(w, h, JSON.stringify(r))
  await p.close()
}
await b.close()
