// Item 839 probe: per region on the game board, the infinite animations running and the landmark's width against its hex.
import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(url)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.map-wrap svg.map .region-hex').first().waitFor()
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => Array.from(document.querySelectorAll('.map-wrap svg.map .region-hex')).map((hex) => {
    const id = hex.getAttribute('data-region')
    const els = new Set()
    for (const a of hex.getAnimations({ subtree: true })) if (a.playState === 'running' && a.effect?.getTiming().iterations === Infinity) els.add(a.effect.target)
    const tagged = Array.from(hex.querySelectorAll('[data-ambient]')).filter((e) => e.getAnimations({ subtree: true }).some((a) => a.playState === 'running'))
    const hw = hex.querySelector('polygon').getBoundingClientRect().width
    const lm = hex.querySelector('.board-landmark')
    const lw = lm ? lm.getBoundingClientRect().width : 0
    return `${id}: anims ${els.size} [${Array.from(els).map((e) => e.getAttribute('class')).join(',')}] tagged ${tagged.length} lm ${(lw / hw * 100).toFixed(0)}%`
  }))
  console.log(w, '\n' + r.join('\n'))
  await p.close()
}
await b.close()
