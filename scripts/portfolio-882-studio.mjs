// Plan 882 line 4 probe: the portfolio's studio track with lane A busy and lane B at one session (a lettered guest
// notch on row A). Shots P and D: OUT=prefix, PORT (dist-site preview).
import { chromium } from '@playwright/test'
const NOW = Math.floor(Date.now() / 1000)
const games = ['cathnivore', 'hedgerow', 'runnel', 'nightshift']
const sessions = Array.from({ length: 22 }, (_, i) => ({ lane: 'A', start: NOW - (23 - i) * 3600, end: NOW - (22.4 - i) * 3600, game: games[i % 4], subjects: ['A change'] }))
sessions.push({ lane: 'B', start: NOW - 0.6 * 3600, end: NOW - 0.1 * 3600, game: 'runnel', subjects: ['Runnel: a change'] })
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.route('**/studio.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ generated: NOW, sessions }) }))
  await p.goto(`http://localhost:${process.env.PORT ?? 4175}/`)
  await p.waitForTimeout(1800)
  const t = p.locator('[data-studio-track]')
  await t.scrollIntoViewIfNeeded()
  const bb = await t.boundingBox()
  await p.screenshot({ path: `${process.env.OUT}-${n}.png`, clip: { x: 0, y: Math.max(0, bb.y - 60), width: w, height: Math.min(200, h) } })
  await p.close()
}
await b.close()
