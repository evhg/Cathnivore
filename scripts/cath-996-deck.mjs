// Plan item 996 line 3: the phone campaign deck (390x844 2x): chapter 1's medals and the next card's peek.
// Usage: node scripts/cath-996-deck.mjs out.png [w] [h] [completed,comma,list]
import { chromium } from 'playwright'
const [out, w = 390, h = 844, done = 'fresh-meat'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: +w < 600, isMobile: +w < 600, colorScheme: process.env.DARK ? 'dark' : 'light' })
await p.addInitScript((d) => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: d ? d.split(',') : [], tutorialDone: true, medals: { 'fresh-meat': ['win', 'trust', 'fast'] } })), done)
await p.goto('http://localhost:4173/cathnivore/')
await p.getByRole('button', { name: 'Campaign' }).click()
await p.waitForTimeout(900)
const first = p.locator('.cmp-path > .cmp-stop').first()
await first.evaluate((e) => e.scrollIntoView({ inline: 'start', block: 'nearest' }))
await p.waitForTimeout(700)
await p.screenshot({ path: out })
console.log(JSON.stringify(await p.evaluate(() => {
  const bx = (e) => e && [e.getBoundingClientRect()].map((r) => [r.x, r.y, r.right, r.bottom].map(Math.round))[0]
  const s = document.querySelector('.cmp-path > .cmp-stop')
  return { card: bx(s?.querySelector('.cmp-card')), art: bx(s?.querySelector('.cmp-vignette')), seals: [...(s?.querySelectorAll('[class*=medal], [class*=seal]') ?? [])].map((e) => [String(e.className).slice(0, 40), bx(e)]).slice(0, 8), next: bx(document.querySelectorAll('.cmp-path > .cmp-stop')[1]) }
})))
await b.close()
