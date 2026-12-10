// Plan item 961 probe: Cath at bust, half and full framing side by side (same pose and outfit), to compare the hands.
// Usage: npx tsx scripts/cath-961-framings.ts <out.png>
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { cathSvg, type CathFraming, type CathPoseId } from '../shared/cath/cath'

const out = process.argv[2] ?? 'framings.png'
const css = readFileSync(new URL('../shared/cath/cath.css', import.meta.url), 'utf8')
const rows: [CathFraming, CathPoseId][] = [['bust', 'clasped'], ['bust', 'wave'], ['half', 'clasped'], ['half', 'point'], ['full', 'clasped'], ['full', 'present']]
const figs = rows.map(([framing, pose]) => `<div class="f">${cathSvg({ framing, pose })}<p>${framing}/${pose}</p></div>`).join('')
const html = `<!doctype html><style>${css} body{margin:0;background:#f4ead8;display:flex;align-items:flex-end;gap:8px;padding:8px;font:12px sans-serif}.f{width:230px}.f svg{width:100%;height:auto;display:block}</style>${figs}`
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const p = await b.newPage({ viewport: { width: 1440, height: 760 }, deviceScaleFactor: 1 })
await p.setContent(html)
await p.screenshot({ path: out })
await b.close()
