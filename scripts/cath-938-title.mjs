// Plan item 938 probe: the title on a fresh save and a played one, P and D; measures the hero button, the stamp and
// Cath's bubble tail. Needs a preview of dist/ on :4173 (npx vite preview --port 4173). OUT=<dir> for shots.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const URL = process.env.URL ?? 'http://localhost:4173/cathnivore/'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const played = JSON.stringify({ version: 1, completed: [], playedAny: true })
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  for (const save of ['fresh', 'played']) {
    for (const theme of process.env.DARK ? ['light', 'dark'] : ['light']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: theme })
      await page.addInitScript((s) => { if (s) localStorage.setItem('cathnivore:campaign:v1', s) }, save === 'played' ? played : null)
      await page.goto(URL)
      await page.waitForSelector('.title-menu')
      await page.waitForTimeout(2500)
      const m = await page.evaluate(() => {
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
        const btn = (name) => [...document.querySelectorAll('.title-menu button')].find((b) => b.textContent.trim().startsWith(name))
        const camp = btn('Campaign'), quick = btn('Quick Game')
        const stamp = document.querySelector('.title-cta-stamp')
        const line = document.querySelector('.title-cath-line')
        const tail = line && getComputedStyle(line, '::after')
        return { first: document.querySelector('.title-screen')?.getAttribute('data-first'), campaign: r(camp), quick: r(quick), stamp: r(stamp), stampFont: stamp && getComputedStyle(stamp).fontSize, line: r(line), lineText: line?.textContent, tailDisplay: tail?.display, notes: [...document.querySelectorAll('.title-cta-after')].map((n) => [n.textContent, getComputedStyle(n).fontSize]) }
      })
      if (m.campaign && m.quick) m.areaRatio = +((m.campaign.w * m.campaign.h) / (m.quick.w * m.quick.h)).toFixed(2)
      console.log(vp, save, theme, JSON.stringify(m))
      await page.screenshot({ path: `${OUT}/${vp}-${save}-${theme}.png` })
      await page.close()
    }
  }
}
await browser.close()
