import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (let t = 0; t < 14; t++) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto('http://localhost:4173/?e2eAutoplay=1&e2eAutoplayUntil=7')
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.waitForFunction(() => document.querySelector('.end-screen') || Number(document.querySelector('.map-wrap svg.map[data-round]')?.getAttribute('data-round') ?? 0) >= 7, null, { timeout: 60000 })
  await p.waitForTimeout(800)
  const r = await p.evaluate(() => {
    const out = []
    for (const hex of document.querySelectorAll('.map-wrap svg.map .region-hex')) {
      const lm = hex.querySelector('.board-landmark'); if (!lm) continue
      for (const a of lm.getAnimations({ subtree: true })) if (a.effect?.getTiming().iterations === Infinity) { a.pause(); a.currentTime = 0 }
      const l = lm.getBoundingClientRect()
      for (const el of hex.querySelectorAll('[data-piece]')) {
        const r = el.getBoundingClientRect()
        if (r.left < l.right && l.left < r.right && r.top < l.bottom && l.top < r.bottom) {
          const parts = Array.from(el.querySelectorAll('*')).map((c) => { const q = c.getBoundingClientRect(); return [c.tagName, c.getAttribute('class'), Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)] }).filter((q) => q[2] < l.right && l.left < q[4] && q[3] < l.bottom && l.top < q[5])
          const lmParts = Array.from(lm.querySelectorAll('*')).map((c) => { const q = c.getBoundingClientRect(); return [c.tagName, c.getAttribute('class') ?? c.getAttribute('d')?.slice(0, 20), Math.round(q.right * 10) / 10] }).sort((a, b) => b[2] - a[2]).slice(0, 4)
          out.push({ lmParts, tf: lm.getAttribute('transform'), hex: hex.dataset.region, lm: lm.dataset.landmark, l: [l.left, l.top, l.right, l.bottom].map(Math.round), piece: el.dataset.piece, r: [r.left, r.top, r.right, r.bottom].map(Math.round), parts: parts.slice(2, 6).map((q) => q.slice(1, 3)), anims: el.getAnimations({ subtree: true }).map((a) => a.animationName + ':' + a.playState) })
        }
      }
    }
    return out
  })
  if (r.length) console.log(JSON.stringify(r, null, 1))
  else console.log('clean')
  await p.close()
}
await b.close()
