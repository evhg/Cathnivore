// Plan item 978: a try of the phone fan as injected CSS (the playable cards' wrappers shrink, their faces keep their
// width, so each overlaps the next; the spines and the not-yet pile out of the row): shots and the cards' face boxes.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const css = `
.action-tray .actions { overflow-x: hidden; scroll-snap-type: none; mask-image: none; padding-inline: 16px; margin-inline: 0; gap: 0; }
.action-tray .actions > .action-head, .action-tray .actions > .action-head-later ~ * { display: none; }
.action-tray .actions > .action-item { flex: 0 1 110px; min-width: 44px; width: auto; }
.action-tray .actions > .action-item > button:first-child { width: 110px; flex: none; }
`
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage()
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1500)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2000)
  await p.addStyleTag({ content: css }); await p.waitForTimeout(800)
  console.log(w, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.actions > .action-item')].filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)] }))))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/fan-${w}.png` })
}
await b.close()
