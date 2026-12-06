// Plan item 879: her line against the scoreboard at D for seeds whose hand deals one row or two (the column is
// bottom-anchored, so a taller hand lifts her line). SEEDS=1,4,13 OUT=<prefix> W=1440 H=900 PORT.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const [w, h] = [+(process.env.W ?? 1440), +(process.env.H ?? 900)]
for (const seed of (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',')) {
  const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await p.goto(`http://localhost:${process.env.PORT ?? 4173}/`)
  await p.getByText('Quick Game').click()
  await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = p.getByRole('button', { name: 'Advanced' }); if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
  await p.locator('input[inputmode="numeric"]').fill(seed)
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.table-cath').waitFor(); await p.waitForTimeout(+(process.env.WAIT ?? 1800))
  const m = await p.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) } }
    return { board: r('.market-board'), line: r('.table-cath-line'), fig: r('.table-cath-figure'), counter: r('.cath-counter'), rows: !!document.querySelector('.table-hand[data-rows]') }
  })
  console.log(seed, JSON.stringify(m), 'gap', m.line.t - m.board.b)
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}-s${seed}.png`, clip: { x: 0, y: 0, width: 760, height: h } })
  await p.close()
}
await b.close()
