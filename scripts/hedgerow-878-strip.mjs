// Plan item 878 probe: the act map on a phone, a save through level N (3 stars each), shot at P and D.
// OUT=dir, TAG=name, LAST=33 (last won level), PORT=4175.
import { chromium } from 'playwright'
const port = process.env.PORT ?? '4175', last = Number(process.env.LAST ?? 33), out = process.env.OUT ?? '.', tag = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport: name === 'P' && process.env.W ? { width: Number(process.env.W), height: Number(process.env.H) } : vp, deviceScaleFactor: 1, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await page.goto(`http://localhost:${port}/hedgerow/?2d`)
  const stars = Object.fromEntries(Array.from({ length: last }, (_, i) => [String(i + 1), i % 4 === 1 ? 2 : 3]))
  const seen = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), true]))
  await page.evaluate(([s, sb]) => { localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: sb, tips: {} })); localStorage.setItem('hedgerow:fog', '9') }, [stars, seen])
  await page.goto(`http://localhost:${port}/hedgerow/?2d`)
  await page.waitForTimeout(2500)
  const info = await page.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
    const cur = document.querySelector('.act:has(.you)') ?? document.querySelector('.act.act-has-card')
    return { scrollY, head: r(cur?.querySelector('.act-head')), strip: r(cur?.querySelector('.act-strip')), pips: [...(cur?.querySelectorAll('.act-strip [data-stop]') ?? [])].map(r), top: r(document.querySelector('#screen-select header, #screen-select .select-top, #screen-select > :first-child')), stops: [...(cur?.querySelectorAll('.level, [data-level]') ?? [])].slice(0, 12).map((e) => ({ id: e.dataset.level ?? e.textContent?.slice(0, 6), ...r(e) })) }
  })
  console.log(name, JSON.stringify(info))
  await page.screenshot({ path: `${out}/${tag}-${name}.png` })
  await page.close()
}
await browser.close()
