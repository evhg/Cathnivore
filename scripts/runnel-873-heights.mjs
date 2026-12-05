import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[1440, 900], [1280, 720], [1100, 700], [1920, 1080], [1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  const out = []
  for (const res of [{}, { '2026-12-04': { number: 1, timeMs: 1, taps: 1, par: 2 } }]) {
    await p.goto('http://localhost:4175/runnel/?nohelp')
    await p.evaluate((r) => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: r, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true })), res)
    await p.goto('http://localhost:4175/runnel/?nohelp'); await p.waitForTimeout(600)
    out.push(await p.evaluate(() => Math.round(document.getElementById('rail-figures').getBoundingClientRect().height * 10) / 10))
  }
  console.log(w, h, out)
}
await b.close()
