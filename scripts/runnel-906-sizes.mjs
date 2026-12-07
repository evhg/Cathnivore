// Plan item 906: how many times Cath moves over her five stops, per phone size and day.
import { chromium } from '@playwright/test'
const base = process.argv[2] ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of (process.env.SIZES ?? '390x844,360x780,375x667,430x932').split(',').map((s) => s.split('x').map(Number))) {
  for (const day of ['2026-12-03', '2026-12-06', '2026-12-08', '2026-12-10']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage()
    await p.clock.setFixedTime(new Date(`${day}T10:00:00Z`))
    await p.goto(`${base}/runnel/?nohelp`)
    await p.waitForSelector('#board .tiles > g.cell'); await p.waitForTimeout(800)
    const at = []
    for (const s of [0, 1, 2, 3, 4]) {
      await p.evaluate((s) => window.runnelTest.walkTo(s), s)
      await p.waitForTimeout(1400)
      if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/${w}-${day}-${s}.png` })
      at.push(await p.evaluate(() => { const e = document.getElementById('valley-walker'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)] }))
    }
    const moves = at.slice(1).filter((q, i) => q && at[i] && Math.hypot(q[0] - at[i][0], q[1] - at[i][1]) > 8).length
    console.log(`${w}x${h} ${day} moves ${moves} ${at.map((q) => (q ? q.join(',') : '-')).join(' ')}`)
    await p.context().close()
  }
}
await b.close()
