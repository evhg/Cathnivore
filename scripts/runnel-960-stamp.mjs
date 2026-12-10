// Plan item 960 line 1 probe: the phone daily peek's crop stamp against the result's text (needs dist-site on :4180).
// node scripts/runnel-960-stamp.mjs <out.png> [crop words to force, e.g. 'a strawberry']
import { chromium } from 'playwright'
const [out, force] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await p.goto('http://localhost:4180/runnel/?shotwin&nohelp'); await p.waitForTimeout(5000)
if (force) await p.evaluate((f) => { document.querySelector('#strip-plant b').lastChild.textContent = f }, force)
await p.waitForTimeout(200)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
  const stamp = document.getElementById('strip-plant')
  const s = stamp.getBoundingClientRect()
  const texts = [...document.querySelectorAll('.strip-text > :not(#strip-plant)')].filter((e) => e.getBoundingClientRect().height > 0)
  return { stamp: r(stamp), strip: r(document.getElementById('win-strip')), cap: stamp.querySelector('.sp-cap').textContent, overlaps: texts.filter((e) => { const q = e.getBoundingClientRect(); return q.left < s.right && q.right > s.left && q.top < s.bottom && q.bottom > s.top }).map((e) => `${e.className}:${r(e)}`), textLeft: Math.min(...texts.map((e) => Math.round(e.getBoundingClientRect().left))) }
})))
await p.screenshot({ path: out, clip: { x: 0, y: 660, width: 390, height: 184 } })
await b.close()
