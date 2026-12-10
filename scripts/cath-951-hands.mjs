// Plan item 951 probe: Pell's hands on the desk memo's foot (a Quick Game's first turn, seed 7, VP=<w>x<h>, DARK=1);
// prints the hands', the memo's and the pips' boxes and shoots a 3x crop to argv[2]. Needs a preview of dist/ on :4173.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const [W, H] = (process.env.VP ?? '1440x900').split('x').map(Number)
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 3, colorScheme: process.env.DARK ? 'dark' : 'light' })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto('http://localhost:4173/cathnivore/?seed=7')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.waitForTimeout(6000)
const r = await p.evaluate(() => { const h = document.querySelector('.rival-hands').getBoundingClientRect(); const m = document.querySelector('.plan-strip').getBoundingClientRect(); const pips = [...document.querySelectorAll('.plan-strip-dial i')].map(e => e.getBoundingClientRect()).map(r => [r.x, r.y, r.right, r.bottom].map(Math.round)); return { h: [h.x, h.y, h.right, h.bottom].map(Math.round), memo: [m.x, m.y, m.right, m.bottom].map(Math.round), pips: pips.filter((q) => q[2]) } })
console.log(JSON.stringify(r))
await p.screenshot({ path: process.argv[2], clip: { x: Math.max(0, r.h[0] - 60), y: Math.max(0, r.h[1] - 60), width: 200, height: 120 } })
await b.close()
