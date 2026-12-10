// Plan item 963 probe: the desktop win card against the solved board's tiles and Bea's garden tag (needs dist-site on
// :4180). node scripts/runnel-963-card.mjs <out.png> [w h]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, results: {} })))
await p.goto('http://localhost:4180/runnel/?nohelp&shotsolve'); await p.waitForTimeout(2500)
await p.locator('[data-last]').click()
await p.waitForTimeout(5000)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (q) => [q.left, q.top, q.right, q.bottom].map(Math.round)
  const card = document.getElementById('win-strip').getBoundingClientRect()
  const tiles = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
  const meets = (a, q) => a.left < q.right && q.left < a.right && a.top < q.bottom && q.top < a.bottom
  const tag = document.querySelector('.bea-garden .farm-sign')?.getBoundingClientRect()
  return { card: r(card), board: r(document.getElementById('board').getBoundingClientRect()), tilesBottom: Math.round(Math.max(...tiles.map((t) => t.bottom))), tilesTop: Math.round(Math.min(...tiles.map((t) => t.top))), tileWidth: Math.round(Math.max(...tiles.map((t) => t.right)) - Math.min(...tiles.map((t) => t.left))), covered: tiles.filter((t) => meets(card, t)).length, of: tiles.length, tag: tag ? r(tag) : null, tagUnder: !!tag && meets(card, tag) }
})))
await p.screenshot({ path: out })
await b.close()
