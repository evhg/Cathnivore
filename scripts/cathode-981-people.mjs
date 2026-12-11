// Plan item 981: passers-by against the ground behind them on a phone (844x390, phone quality). Shoots the frozen
// street (?shot) with and without the street's people (meshes named streetlife*), takes the pixels they cover and
// prints the luma of each person's pixels against the same pixels without them (accept 2:1 either way).
// Usage: npx vite games/cathode --port 4190, then node scripts/cathode-981-people.mjs <outdir> [extra-qs]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
const [out, qs = ''] = process.argv.slice(2)
const base = process.env.BASE ?? 'http://127.0.0.1:4190'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/?play&class=ghost&shot${qs}`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3 && !!document.getElementById('loading')?.hidden, null, { timeout: 400000 })
await p.waitForTimeout(3000)
const hud = () => p.evaluate(() => { for (const e of document.querySelectorAll('body > *:not(canvas)')) if (!e.contains(document.querySelector('canvas'))) e.style.visibility = 'hidden' })
await hud()
const frames = async () => { const f0 = await p.evaluate(() => window.cathode.stats.frames); await p.waitForFunction((f) => window.cathode.stats.frames >= f + 3, f0, { timeout: 120000 }) }
await frames(); await p.screenshot({ path: `${out}/people-on.png` })
const n = await p.evaluate(() => { let n = 0; window.cathode.world.scene.traverse((o) => { if (o.name.startsWith('streetlife')) { o.visible = false; n++ } }); return n })
await frames(); await p.screenshot({ path: `${out}/people-off.png` })
console.log('hid', n, 'meshes')
await b.close()
execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
import numpy as np
d=sys.argv[1]
on=np.asarray(Image.open(d+'/people-on.png').convert('RGB')).astype(float)/255
off=np.asarray(Image.open(d+'/people-off.png').convert('RGB')).astype(float)/255
lin=lambda c: np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
Y=lambda im: 0.2126*lin(im[...,0])+0.7152*lin(im[...,1])+0.0722*lin(im[...,2])
a,b=Y(on),Y(off)
m=np.abs(on-off).max(axis=2)>0.06
# 4-connected components, no scipy: a flood fill over the mask
lab=np.zeros(m.shape,int); k=0
H,W=m.shape
for y0,x0 in zip(*np.nonzero(m)):
  if lab[y0,x0]: continue
  k+=1; st=[(y0,x0)]; lab[y0,x0]=k
  while st:
    y,x=st.pop()
    for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
      if 0<=yy<H and 0<=xx<W and m[yy,xx] and not lab[yy,xx]: lab[yy,xx]=k; st.append((yy,xx))
rows=[]
for i in range(1,k+1):
  mm=lab==i
  if mm.sum()<400: continue
  ys,xs=np.nonzero(mm)
  pa,pb=np.median(a[mm]),np.median(b[mm])
  r=max(pa,pb)/max(1e-4,min(pa,pb))
  rows.append((r,xs.min(),ys.min(),xs.max(),ys.max(),mm.sum(),pa,pb))
rows.sort()
for r in rows: print('ratio %.2f  box %d,%d-%d,%d  px %d  person %.4f ground %.4f'%r)
print('people', len(rows), 'at 2:1 or more', sum(1 for r in rows if r[0]>=2))
`, out], { stdio: 'inherit' })
