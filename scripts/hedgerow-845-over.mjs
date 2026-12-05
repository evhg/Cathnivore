// Plan item 845 probe: at l27/l34 round 18 (2D sandbox, P and D), what is drawn over each depot's TO GO board, and the
// wave pill's box against the plots. Needs a dist-site preview on :4175 (SITE_URL overrides).
// Usage: node scripts/hedgerow-845-over.mjs [outDir]
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.argv[2]
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [vp, tag] of [[{ width: 390, height: 844 }, 'P'], [{ width: 1440, height: 900 }, 'D']]) {
  for (const level of (process.env.LEVELS ?? '27,34').split(',').map(Number)) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: out ? 2 : 1 })
    await page.goto(`${base}/hedgerow/?sandbox=1&2d`)
    await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level])
    await page.goto(`${base}/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate((build) => {
      const h = window.hedgerow, g = h.game()
      const path = [...g.level.path, ...(g.level.path2 ?? [])]
      const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
      const spots = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
      spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
      let n = 0
      for (const [, c, r] of spots) { if (n >= 12) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
      g.wave = Math.min(17, g.level.waves.length - 2)
      if (!build) h.sendWave(g, true)
      h.refresh()
    }, !!process.env.BUILD)
    const seen = new Map()
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(700)
      const r = await page.evaluate(() => {
        document.getElementById('bubble').hidden = true
        const res = []
        const depots = document.getElementById('depots')
        const later = [...document.querySelectorAll('#stage *')].filter((e) => depots && !depots.contains(e) && (depots.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width && !e.closest('[hidden]'))
        for (const b of document.querySelectorAll('.depot-board')) {
          const q = b.getBoundingClientRect()
          for (const e of later) {
            const o = e.getBoundingClientRect()
            if (o.right > q.left && o.left < q.right && o.bottom > q.top && o.top < q.bottom && e.children.length === 0 && getComputedStyle(e).opacity !== '0') res.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}#${e.id}`)
          }
        }
        const pill = [...document.querySelectorAll('[class*="wave"], [class*="pill"], .next-round, .round-pill')].filter((e) => e.getBoundingClientRect().width && e.closest('#stage')).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} ${JSON.stringify(e.getBoundingClientRect().toJSON())}`)
        return { res, pill }
      })
      for (const k of r.res) seen.set(k, (seen.get(k) ?? 0) + 1)
      // every pair of labels as drawn, and badges on beds
      const pairs = await page.evaluate(() => {
        const ls = window.hedgerow.labels(), beds = window.hedgerow.beds()
        const m = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
        const out = []
        for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = m(ls[i], ls[j]); if (a > 4) out.push(`${ls[i].kind}x${ls[j].kind}:${Math.round(a)}`) }
        for (const b of ls.filter((l) => l.kind === 'badge' || l.kind === 'chip')) for (const p of beds) if (m(b, p) > 4) out.push(`${b.kind}xbed`)
        return out
      })
      for (const k of pairs) seen.set(k, (seen.get(k) ?? 0) + 1)
      if (i === 0) console.log(tag, level, 'pills', r.pill, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.depot')].map((d) => ({ dock: d.dataset.dock ?? 'top', small: d.hasAttribute('data-small'), tiny: d.hasAttribute('data-tiny'), d: d.getBoundingClientRect().toJSON(), b: d.querySelector('.depot-board').getBoundingClientRect().toJSON(), r: d.querySelector('.depot-rep').getBoundingClientRect().toJSON() })))))
      if (out && i === 3) await page.screenshot({ path: `${out}/l${level}-${tag}.png` })
    }
    console.log(tag, level, 'over boards:', [...seen.entries()])
    await page.close()
  }
}
await browser.close()
