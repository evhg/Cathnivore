import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w,h] of [[390,844],[360,780]]) {
const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })).newPage()
await p.goto('http://localhost:'+(process.env.PORT||4181)+'/'); await p.waitForTimeout(800); await p.getByText('Quick Game').click(); await p.waitForTimeout(1200)
for (const i of [0,1,2]) { await p.locator('.setup-dot').nth(i).click(); await p.waitForTimeout(900)
 const m = await p.evaluate(() => { const r = document.querySelector('.setup-board-stage .map').getBoundingClientRect(); const s = document.querySelector('.setup-start').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(s.bottom)] })
 console.log(w,h,'step',i+1, m); await p.screenshot({ path: `/tmp/claude-0/-home-user-Cathnivore/b2258bd0-b3fd-5a2b-99ce-fa9b90b1a607/scratchpad/s877/${process.env.TAG||'x'}-${w}-s${i+1}.png` }) }
}
await b.close()
