import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage()
await p.goto('http://localhost:4175/cathnivore/?e2eHandFan=1'); await p.waitForTimeout(1500)
await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
console.log(await p.evaluate(() => { const c = document.querySelector('.actions > .action-item'); const walk = (e, d) => [...e.children].map((k) => '  '.repeat(d) + k.tagName.toLowerCase() + '.' + String(k.getAttribute('class')).split(' ').join('.') + ' ' + Math.round(k.getBoundingClientRect().width) + 'x' + Math.round(k.getBoundingClientRect().height) + '\n' + (d < 3 ? walk(k, d + 1) : '')).join(''); return c.className + '\n' + walk(c, 0) }))
console.log(await p.evaluate(() => [...document.querySelector('.actions').children].map((e) => e.className.toString() + (e.querySelector('button')?.disabled ? ' [disabled]' : '')).join(' | ')))
await b.close()
