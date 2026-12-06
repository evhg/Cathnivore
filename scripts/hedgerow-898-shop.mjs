// Plan item 898 probe: Hedgerow 2D at 1440x900 (and 390x844), level 27 in the build phase; prints every shop packet's
// label font sizes and boxes, the cost tag against the art, and the 'Coming up' convoy icons. node scripts/hedgerow-898-shop.mjs <out-prefix> [level]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const level = +(process.argv[3] ?? 27)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}; for (let i = 1; i < level; i++) stars[i] = 3
for (const [s, w, h] of [['D', 1440, 900], ['P', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', st), JSON.stringify({ version: 3, stars, seenBefore: { [level]: true }, seen: {}, tips: { all: true } }))
  await p.goto(`${base}/hedgerow/?2d&level=${level}`)
  await p.getByText('Play', { exact: true }).last().click({ timeout: 8000 }).catch(() => {})
  await p.waitForFunction(() => !!document.querySelector('.tray-tower'), null, { timeout: 60000 })
  await p.waitForTimeout(3000)
  console.log(s, JSON.stringify(await p.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
    const texts = (root) => [...root.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.checkVisibility?.()).map((e) => `${e.className}:'${e.textContent.trim().slice(0, 14)}'@${getComputedStyle(e).fontSize}`)
    const towers = [...document.querySelectorAll('.tray-tower')].filter((e) => e.checkVisibility?.()).map((t) => ({ kind: t.dataset.kind, box: r(t), tab: t.tabIndex, tag: t.tagName, art: [...t.querySelectorAll('img, svg, canvas')].slice(0, 1).map(r)[0], cost: r(t.querySelector('.build-cost') ?? t), texts: texts(t) }))
    const up = [...document.querySelectorAll('[class*=coming], [class*=upcoming], [class*=next-up], [class*=preview]')].filter((e) => e.checkVisibility?.()).slice(0, 4).map((e) => ({ cls: e.className, box: r(e), imgs: [...e.querySelectorAll('img, svg')].slice(0, 8).map(r), texts: texts(e).slice(0, 10) }))
    return { towers, up }
  }), null, 1))
  await p.screenshot({ path: `${out}-${s}.png` })
  await p.close()
}
await b.close()
