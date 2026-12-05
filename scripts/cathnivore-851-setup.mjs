// Plan item 851: shoot the Setup at D (1440x900, 1280x720) and P, and measure the acceptance: the smallest visible
// text size, producer card heights, scroll, and the contrast of unselected option text.
// Usage: node scripts/cathnivore-851-setup.mjs <outdir> [tag]
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'e2e/screenshots'
const tag = process.argv[3] ?? 'shot'
const base = process.env.URL ?? 'http://localhost:4173/'
const sizes = [
  ['D', 1440, 900, 1],
  ['D720', 1280, 720, 1],
  ['P', 390, 844, 3],
  ...(process.env.MORE ? [['D1080', 1920, 1080, 1], ['D1100', 1100, 800, 1]] : []),
]
const browser = await chromium.launch()
for (const [name, w, h, dpr] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr === 3 ? 2 : 1, isMobile: dpr === 3, hasTouch: dpr === 3 })
  await page.goto(base)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}/${tag}-${name}.png` })
  const m = await page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.visibility !== 'hidden' && s.opacity !== '0'
    }
    const small = []
    const walker = document.createTreeWalker(document.querySelector('main.setup') ?? document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue
      const el = n.parentElement
      if (!vis(el) || el.closest('svg')) continue
      // screen-reader-only text (clipped to 1 px) and zero-size text aren't on the screen
      let hidden = false
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const r = a.getBoundingClientRect()
        if (r.width <= 1.5 || r.height <= 1.5) hidden = true
      }
      if (hidden || parseFloat(getComputedStyle(el).fontSize) === 0) continue
      const fs = parseFloat(getComputedStyle(el).fontSize)
      if (fs < 14) small.push(`${fs}px ${el.className || el.tagName}: ${n.textContent.trim().slice(0, 30)}`)
    }
    const cards = [...document.querySelectorAll('.producer-card')].map((c) => Math.round(c.getBoundingClientRect().height))
    const tall = [...document.querySelectorAll('main.setup *')].filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 6).map((e) => `${e.className || e.tagName} ${Math.round(e.getBoundingClientRect().bottom)}`)
    // contrast of unselected options' text: colour composited over the nearest opaque background
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number)
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const bgOf = (el) => { for (let a = el; a; a = a.parentElement) { const c = rgb(getComputedStyle(a).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > 0.9) return c } return [255, 255, 255] }
    const probe = document.createElement('i'); document.body.append(probe)
    const resolve = (c) => { probe.style.color = c; return rgb(getComputedStyle(probe).color) }
    const contrast = []
    const unpicked = [...document.querySelectorAll('.setup-mode label, .layout-tile, .price-tag, .producer-card')].filter((l) => !l.querySelector('input:checked'))
    for (const l of unpicked) for (const t of l.querySelectorAll('.place-word, .layout-name, .memo-slip-stamp, .pc-name, .pc-ability')) {
      if (!vis(t) || t.getBoundingClientRect().width <= 1.5) continue
      const fg = resolve(getComputedStyle(t).color); const bg = bgOf(t); const a = fg[3] ?? 1
      const mix = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a))
      const L1 = lum(mix), L2 = lum(bg)
      contrast.push(`${(t.className || '').toString().slice(0, 16)} ${t.textContent.trim().slice(0, 14)} ${((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2)}`)
    }
    return { contrast, small: [...new Set(small)], cards, scroll: document.scrollingElement.scrollHeight - innerHeight, tall }
  })
  console.log(name, JSON.stringify(m, null, 1))
  await page.close()
}
await browser.close()
