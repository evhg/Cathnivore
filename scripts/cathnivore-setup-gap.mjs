import { chromium } from '@playwright/test'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780], [375, 667], [430, 932], [412, 915]]) {
  const p = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage()
  await p.goto('http://localhost:4181/'); await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  const g = await p.evaluate(async () => {
    for (let e = document.querySelector('.setup'); e; e = e.parentElement) e.scrollTop = e.scrollHeight
    document.scrollingElement.scrollTop = document.scrollingElement.scrollHeight
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const start = document.querySelector('.setup > button.setup-start').getBoundingClientRect()
    const above = [...document.querySelectorAll('.setup > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0 && r.bottom <= start.top + 1)
    const card = document.querySelector('.producer-card').getBoundingClientRect()
    return { gap: Math.round(start.top - Math.max(...above.map((r) => r.bottom))), cardBottom: Math.round(card.bottom), start: Math.round(start.top), scroll: document.scrollingElement.scrollHeight - innerHeight, board: Math.round(document.querySelector('.setup-board-stage').getBoundingClientRect().height) }
  })
  console.log(w, h, JSON.stringify(g))
}
await browser.close()
