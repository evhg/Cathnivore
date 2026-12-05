import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [vw, vh, tag] of [[390, 844, 'P'], [1440, 900, 'D']]) for (const [path, name] of [['/', 'port'], ['/games/', 'games']]) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  await p.goto(`http://localhost:4186${path}`)
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/${name}-${tag}.png` })
  const imgs = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.currentSrc.includes('nightshift')).map((i) => { const r = i.getBoundingClientRect(); const cs = getComputedStyle(i); return { src: i.currentSrc.split('/').pop(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fit: cs.objectFit, pos: cs.objectPosition } }))
  console.log(tag, name, JSON.stringify(imgs))
  await ctx.close()
}
await b.close()
