import { chromium } from '@playwright/test'
const out = process.argv[2], tag = process.argv[3] ?? 'x'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [name, vp, dsf, mob] of [['P', {width:390,height:844}, 2, true], ['P375', {width:375,height:812}, 2, true], ['P360', {width:360,height:780}, 2, true], ['P430', {width:430,height:932}, 2, true]]) {
  for (const scheme of (process.env.SCHEMES ?? 'light,dark').split(',')) {
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: mob, hasTouch: mob, colorScheme: scheme })
  const p = await c.newPage()
  await p.goto('http://localhost:4180/runnel/')
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('runnel:v1') ?? '{}'), version: 1, climbDone: true, seenHelp: true })))
  await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(2000)
  const m = await p.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    return { face: r('.app > .host .host-face'), line: r('.app > .host .host-line'), stage: r('.app > .stage'), board: r('.board, svg.board'), foot: r('.app > .foot'), garden: r('.garden, [class*=garden]') }
  })
  console.log(name, scheme, JSON.stringify(m))
  await p.screenshot({ path: `${out}/${tag}-${name}-${scheme}.png` })
  await p.screenshot({ path: `${out}/${tag}-${name}-${scheme}-crop.png`, clip: { x: 0, y: m.face[1] - 90, width: vp.width, height: 260 } })
  await c.close()
  }
}
await b.close()
