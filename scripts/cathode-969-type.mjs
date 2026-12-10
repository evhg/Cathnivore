// Plan item 969 line 7 probe: NIGHT SHIFT text under 13 px on the class pick and the title at D (needs dist-site on
// :4180). node scripts/cathode-969-type.mjs [w h]
import { chromium } from 'playwright'
const [w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'low' })))
const small = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(''); return t && parseFloat(getComputedStyle(e).fontSize) < 12.5 && getComputedStyle(e).visibility !== 'hidden' }).map((e) => `${e.className}:${[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('').slice(0, 24)}:${getComputedStyle(e).fontSize}`).slice(0, 30))
await p.goto('http://localhost:4180/nightshift/'); await p.waitForTimeout(8000)
console.log('title', JSON.stringify(await small()))
await p.goto('http://localhost:4180/nightshift/?play')
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(4000)
console.log('pick', JSON.stringify(await small()))
await b.close()
