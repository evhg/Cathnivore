// Probe: Runnel's board box before and after ?shotwin at a desktop size (red E2E, runnel-win 1280x720).
import { chromium } from 'playwright'
const base = process.env.SITE_URL || 'http://localhost:4175'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
await p.emulateMedia({ reducedMotion: 'reduce' })
const box = () => p.evaluate(() => {
  const ps = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round) }
  return { tiles: [Math.min(...ps.map((r) => r.left)), Math.min(...ps.map((r) => r.top))].map(Math.round), board: r('#board'), say: r('#valley-say'), cath: r('#valley-cath'), main: r('main') }
})
await p.goto(base + '/runnel/?nohelp'); await p.waitForTimeout(1200); console.log('before', JSON.stringify(await box()))
if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '-a.png' })
await p.goto(base + '/runnel/?shotwin&nohelp'); await p.locator('#win-strip').waitFor({ state: 'visible' }); await p.waitForTimeout(1500); console.log('after ', JSON.stringify(await box()))
if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '-b.png' })
await b.close()
