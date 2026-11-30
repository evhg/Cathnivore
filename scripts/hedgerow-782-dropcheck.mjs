// Plan item 782: is Coming up dropped from the desktop column at l27, round 16 next (fresh game)?
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const port of (process.env.PORTS ?? '4180').split(',')) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto(`http://localhost:${port}/hedgerow/?2d&sandbox=1&level=27`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 30000 })
  await p.evaluate(() => { const a = document.querySelector('#btn-auto'); if (a?.getAttribute('aria-pressed') === 'true') a.click(); window.hedgerow.game().wave = Number(new URL(location.href).searchParams.get('w') ?? 1) })
  await p.waitForTimeout(1500)
  console.log(port, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.panel .fit-dropped')].map((e) => e.className))))
  await p.close()
}
await b.close()
