// Plan item 980: a vm-lab frame (npx vite games/cathode --port 4190 first). node scripts/cathode-980-lab.mjs out.png 'gun=pin&view=side' [W H]
import { chromium } from '@playwright/test'
const [out, qs, W = 1440, H = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: +W, height: +H } })
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto(`http://127.0.0.1:4190/vm-lab.html?${qs}`)
await p.waitForFunction(() => window.vmlabReady, null, { timeout: 240000 })
await p.screenshot({ path: out })
await b.close()
