// Plan item 854 probe: when Bea's garden tag changes place on a solved daily (?shotwin), with Bea's box and the
// garden's scale at each change (VW x VH).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +(process.env.VW ?? 1440), height: +(process.env.VH ?? 900) } })
await p.addInitScript(() => {
  const t0 = performance.now()
  window.__log = []
  new MutationObserver((ms) => {
    for (const m of ms) {
      const g = m.target
      if (!(g instanceof HTMLElement) || !g.classList.contains('bea-garden')) continue
      const bea = g.querySelector('.bea-runner')?.getBoundingClientRect()
      window.__log.push([Math.round(performance.now() - t0), m.attributeName, g.getAttribute(m.attributeName), getComputedStyle(g).scale, bea ? [Math.round(bea.left), Math.round(bea.top), Math.round(bea.right), Math.round(bea.bottom)] : null])
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-sign-under', 'data-vignette'] })
})
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/runnel/?shotwin&nohelp`)
await p.waitForTimeout(8000)
for (const l of await p.evaluate(() => window.__log)) console.log(JSON.stringify(l))
await b.close()
