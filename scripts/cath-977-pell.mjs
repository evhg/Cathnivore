import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667], [360, 780]]) {
const p = await b.newPage({ viewport: { width: w, height: h } })
await p.addInitScript(() => localStorage.clear())
await p.goto('http://localhost:4180/cathnivore/?e2eHandFan=1'); await p.waitForTimeout(1500)
await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
console.log(w, await p.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round) }
  const cards = [...document.querySelectorAll('*')].filter((e) => e.children.length && /^Scout/.test(e.textContent.trim()) && e.getBoundingClientRect().width < 200).filter((e) => e.getBoundingClientRect().width > 40).map((e) => [String(e.getAttribute("class")).slice(0, 30), r(e)])
  const pell = [...document.querySelectorAll('[class*=pell], [class*=hollowell], [class*=rival]')].filter((e) => e.getBoundingClientRect().width > 30).map((e) => [String(e.getAttribute("class")).slice(0, 30), r(e)])
  return JSON.stringify({ cards: cards.slice(0, 8), pell: pell.slice(0, 5) })
}))
await p.close() }
await b.close()
