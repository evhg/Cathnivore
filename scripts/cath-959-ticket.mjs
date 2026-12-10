// Plan item 959 probe: the phone title's Daily ticket on a fresh save, a returning save with today open, and one with
// today won (streak 3); measures the ticket against Quick Game and its type. Needs a preview of dist/ on :4173.
// OUT=<dir> for shots, DARK=1 for dark too, D=1 for the desktop as well.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const URL = process.env.URL ?? 'http://localhost:4173/cathnivore/'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const played = JSON.stringify({ version: 1, completed: [], playedAny: true })
const day = (d) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10)
const won = JSON.stringify({ results: { [day(2)]: { won: true, regions: 4, trust: 9 }, [day(1)]: { won: true, regions: 5, trust: 11 }, [day(0)]: { won: true, regions: 4, trust: 8 } } })
const sizes = [['P', 390, 844], ...(process.env.NARROW ? [['P360', 360, 780]] : []), ...(process.env.D ? [['D', 1440, 900]] : [])]
for (const [vp, w, h] of sizes) {
  for (const save of ['fresh', 'open', 'won']) {
    for (const theme of process.env.DARK ? ['light', 'dark'] : ['light']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: theme })
      await page.addInitScript(([c, d]) => {
        if (c) localStorage.setItem('cathnivore:campaign:v1', c)
        if (d) localStorage.setItem('cathnivore:daily', d)
      }, [save === 'fresh' ? null : played, save === 'won' ? won : null])
      await page.goto(URL)
      await page.waitForSelector('.title-menu')
      await page.waitForTimeout(2500)
      const m = await page.evaluate(() => {
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.right), b: Math.round(b.bottom) } }
        const quick = [...document.querySelectorAll('.title-menu button')].find((b) => b.textContent.trim().startsWith('Quick Game'))
        const daily = document.querySelector('.title-daily')
        const texts = daily ? [...daily.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => [e.className.baseVal ?? e.className, e.textContent.trim().slice(0, 30), getComputedStyle(e).fontSize, getComputedStyle(e).color]) : []
        return { quick: r(quick), daily: r(daily), text: daily?.innerText.replace(/\n/g, ' | '), texts }
      })
      console.log(vp, save, theme, JSON.stringify(m))
      await page.screenshot({ path: `${OUT}/${vp}-${save}-${theme}.png` })
      if (vp !== 'D') await page.screenshot({ path: `${OUT}/${vp}-${save}-${theme}-crop.png`, clip: { x: 0, y: h - 284, width: w, height: 284 } })
      await page.close()
    }
  }
}
await browser.close()
