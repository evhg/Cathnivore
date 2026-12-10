// Plan item 957: bakes NIGHT SHIFT's Cath face atlas from the 3D sculpt (the title's head, the booking photo's light)
// into games/cathode/public/cath-face/<face>-<256|128>.webp. Needs a dist-site preview (SITE_URL, default :4180).
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4180 & node scripts/cathode-face-atlas.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { FACE_ATLAS_MANIFEST, faceAtlasHash } from './keyart-sources.mjs'

const base = process.env.SITE_URL ?? 'http://localhost:4180'
const out = 'games/cathode/public/cath-face'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await browser.newPage({ viewport: { width: 600, height: 600 } })
p.on('pageerror', (e) => console.log('page error:', e.message))
await p.goto(`${base}/nightshift/?shot&bakeface`)
await p.waitForFunction(() => window.cathodeFaces, null, { timeout: 300000 })
const faces = await p.evaluate(() => window.cathodeFaces)
let total = 0
for (const [name, url] of Object.entries(faces)) {
  if (!url.startsWith('data:image/webp')) throw new Error(`${name}: not WebP`)
  const buf = Buffer.from(url.split(',')[1], 'base64')
  total += buf.length
  writeFileSync(`${out}/${name}.webp`, buf)
  console.log(`${name}.webp ${(buf.length / 1024).toFixed(1)} KiB`)
}
console.log(`atlas ${(total / 1024).toFixed(1)} KiB`)
writeFileSync(FACE_ATLAS_MANIFEST, JSON.stringify({ hash: faceAtlasHash() }, null, 2) + '\n')
await browser.close()
