// Item 848: the class pick's booking photos: CSS size and mean luminance (sRGB relative, 0-1) per class row, from a
// screenshot crop, at D (1440x900) and L (844x390). argv: out dir, tag.
//   npx vite preview --outDir dist-site --port 4186 &  PLAYWRIGHT_CHROMIUM_PATH=... node scripts/ns-848-mugs.mjs <dir> <tag>
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
const [out, tag = 'a'] = process.argv.slice(2)
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
for (const [s, w, h, q] of (process.env.VPS ?? 'D,L').split(',').map((k) => ({ D: ['D', 1440, 900, 'high'], L: ['L', 844, 390, 'phone'] })[k])) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: s !== 'D' })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  const p = await ctx.newPage()
  await p.goto(`${base}?front=classpick&shot&t=8&quality=${q}&class=gunslinger`, { timeout: 180_000 })
  await p.waitForFunction(() => window.cathodeFront?.ready, null, { timeout: 400_000 })
  await p.waitForFunction(() => document.querySelectorAll('.cp-opt-mug .cp-mug-photo').length >= 5, null, { timeout: 120_000 }).catch(() => console.log('no photos'))
  await p.waitForTimeout(2500)
  const rects = await p.evaluate(() => [...document.querySelectorAll('.cp-opt-mug')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }).filter((r) => r[2] > 0))
  const file = `${out}/${tag}-${s}-pick.png`
  await p.screenshot({ path: file, timeout: 300_000 })
  // Mean relative luminance per box (python's PIL decodes the shot).
  const py = `import sys,json\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nlin=lambda c:c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4\nT=[lin(i/255) for i in range(256)]\nout=[]\nfor x,y,w,h in json.loads(sys.argv[2]):\n  px=list(im.crop((round(x),round(y),round(x+w),round(y+h))).getdata())\n  out.append('%dx%d L=%.3f'%(round(w),round(h),sum(0.2126*T[r]+0.7152*T[g]+0.0722*T[b] for r,g,b in px)/len(px)))\nprint(' | '.join(out))`
  console.log(s, execFileSync('python3', ['-c', py, file, JSON.stringify(rects)]).toString().trim())
  await ctx.close()
}
await b.close()
