import { chromium } from '@playwright/test'
const out = process.argv[2] || 'a'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w,h,q] of [[1440,900,'?shotwin&nohelp'],[1440,900,'?shotsolve']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  if (q==='?shotsolve') await p.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, lessonDone: true, seenHelp: true, results: {} })))
  await p.goto('http://localhost:4190/runnel/' + q)
  if (q==='?shotsolve') { await p.locator('[data-last]').waitFor(); await p.locator('[data-last]').click({ force: true }) }
  await p.locator('#win-strip').waitFor({ state: 'visible', timeout: 20000 })
  await p.waitForTimeout(2500)
  const r = await p.evaluate(() => { const g = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom), e.hidden, e.getAttribute('data-spot')||e.getAttribute('data-at')||''] }
    return { strip: g('#win-strip'), say: g('#valley-say'), cath: g('#valley-cath'), rail: g('#rail'), sayText: document.getElementById('valley-say')?.textContent, attrs: [...(document.getElementById('valley-say')?.attributes||[])].map(a=>a.name+'='+a.value).join(' '), sattrs: [...document.getElementById('win-strip').attributes].map(a=>a.name+'='+a.value).join(' ') } })
  console.log(q, JSON.stringify(r))
  console.log(await p.evaluate(() => [...document.querySelectorAll('#win-strip *')].filter(e => e.parentElement.id === 'win-strip' || e.parentElement.parentElement?.id === 'win-strip').map(e => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${e.tagName}.${e.className} ${Math.round(b.top)}-${Math.round(b.bottom)} fs=${cs.fontSize} hidden=${e.hidden}` }).join('\n')))
  await p.screenshot({ path: `/tmp/claude-0/-home-user-Cathnivore/d0b09846-ac87-52ee-860d-758c6b8d7eaf/scratchpad/rw/${out}-${q.slice(1,9)}.png` })
}
await b.close()
