import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`http://localhost:4180/hedgerow/?${process.env.THREE ? '' : '2d&'}sandbox=1&level=${process.env.L ?? 27}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 30000 })
await p.evaluate(() => { const a = document.querySelector('#btn-auto'); if (a?.getAttribute('aria-pressed') === 'true') a.click(); window.hedgerow.game().wave = 13 })
await p.waitForTimeout(process.env.THREE ? 8000 : 1500)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.height)] }
  const chain = []; let e = document.querySelector('.round-strip'); while (e && e !== document.body) { const cs = getComputedStyle(e); chain.push(`${e.className.toString().slice(0,30)} ${Math.round(e.getBoundingClientRect().bottom)} ${cs.overflow} h${Math.round(e.getBoundingClientRect().height)}`); e = e.parentElement }
  return { cars: [...document.querySelectorAll('.round-convoy img')].map((i) => Math.round(i.getBoundingClientRect().width)), strip: r('.round-strip'), li: r('.round-strip li'), btn: r('.round-chip-btn'), threat: r('.round-threat'), trait: r('.round-trait'), locks: r('.intel-locks'), intel: r('.field-intel'), panel: r('.panel'), chain, dropped: [...document.querySelectorAll('.panel [data-dropped], .panel .dropped')].map(x=>x.className) }
})))
await p.screenshot({ path: process.env.OUT ?? '/tmp/claude-0/-home-user-Cathnivore/f87ca5b3-0727-5fbe-9a7c-62f7a10c7e73/scratchpad/m782.png', clip: { x: 1050, y: 320, width: 380, height: 400 } })
await b.close()
