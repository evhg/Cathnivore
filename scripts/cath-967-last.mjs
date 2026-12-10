// Plan item 967 probe: swipe the phone deck to its last card; prints the scroll geometry and which stop is open.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await p.goto('http://localhost:4173/cathnivore/'); await p.waitForTimeout(1200)
await p.getByText('Campaign', { exact: false }).first().click()
await p.waitForTimeout(1500)
await p.evaluate(() => { const l = document.querySelector('.cmp-path'); l.scrollTo({ left: 99999, behavior: 'instant' }) })
await p.waitForTimeout(800)
console.log(JSON.stringify(await p.evaluate(() => { const l = document.querySelector('.cmp-path'); return { sl: l.scrollLeft, max: l.scrollWidth - l.clientWidth, step: l.firstElementChild.offsetWidth, w: l.clientWidth, offs: [...l.children].map((c) => c.offsetLeft), open: [...document.querySelectorAll('.cmp-path > .is-open')].map((e) => e.dataset.chapter), pin: document.querySelector('.cmp-pin.is-picked')?.outerHTML.slice(0, 80) } })))
await b.close()
