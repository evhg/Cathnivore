import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const scheme of (process.env.SCHEMES ?? 'light,dark').split(','))
for (const [n, w, h, touch] of (process.env.SIZES==='P' ? [['P', 390, 844, true]] : [['P', 390, 844, true], ['D', 1440, 900, false]])) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: scheme, deviceScaleFactor: 1 })).newPage()
  await p.goto(base + '/')
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  if (n === 'D') await p.mouse.move(2, 2)
  await p.waitForTimeout(2500)
  console.log(n, scheme, JSON.stringify(await p.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
    return { dock: r('.cath-dock'), bust: r('.cath-dock-bust'), bustsvg: r('.cath-dock-bust svg'), prods: [...document.querySelectorAll('.table-producers-phone .table-producer')].map(e=>{const b=e.getBoundingClientRect();return [e.dataset.tableProducer,Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]}), map: r('.map-wrap'), mapsvg: r('.map-wrap svg'), rival: r('.rival'), bea: r('.beas-drawing'), line: r('.cath-dock-line'), reply: r('.producer-line-bubble') }
  })))
  await p.screenshot({ path: `/tmp/claude-0/s769/${tag}-${n}-${scheme}.png` })
  await p.context().close()
}
await b.close()
