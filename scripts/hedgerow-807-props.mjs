// Plan item 807: act 2's scenery props at 1440x900 (sizes and spots), to see what the finale's larger medallion crowds.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto('http://localhost:4175/hedgerow/?2d')
const stars = {}; for (let i = 1; i <= 13; i++) stars[String(i)] = 3
await p.evaluate((s) => { localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true }, bank: {} })); localStorage.setItem('hedgerow:fog:v1', '2') }, stars)
await p.reload(); await p.locator('.level-card').waitFor(); await p.waitForTimeout(1000)
console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('li.act-has-card .scenery .prop')].map((e) => [e.dataset.prop, e.hidden ? 'hid' : Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().top)]))))
console.log(JSON.stringify(await p.evaluate(() => { const li = document.querySelector('li.act-has-card'); const stops = [...li.querySelectorAll('.stop')].map((e) => e.getBoundingClientRect()); return { top: Math.min(...stops.slice(0, 5).map((r) => r.bottom)), bottom: Math.max(...stops.slice(5).map((r) => r.top)), tops: stops.slice(5).map((r) => Math.round(r.top)), bots: stops.slice(0,5).map((r) => Math.round(r.bottom)), props: [...li.querySelectorAll('.scenery .prop:not([hidden])')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.prop, Math.round(r.top), Math.round(r.bottom), Math.round(r.width)] }) } })))
await b.close()
