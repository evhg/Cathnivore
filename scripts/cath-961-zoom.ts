// Plan item 961 probe: full-length Cath large (clasped, present, point), to judge the sleeves and shoulders.
// Usage: npx tsx scripts/cath-961-zoom.ts <out.png>
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { cathSvg, type CathPoseId } from '../shared/cath/cath'

const out = process.argv[2] ?? 'zoom.png'
const css = readFileSync(new URL('../shared/cath/cath.css', import.meta.url), 'utf8')
const poses: CathPoseId[] = ['clasped', 'present', 'point', 'wave']
const figs = poses.map((pose) => `<div class="f">${cathSvg({ framing: 'full', pose })}</div>`).join('')
const html = `<!doctype html><style>${css} body{margin:0;background:#f4ead8;display:flex;gap:0;font:12px sans-serif}.f{width:360px;height:700px;overflow:hidden}.f svg{width:100%;height:auto;display:block;transform:scale(2.2);transform-origin:50% 12%}</style>${figs}`
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const p = await b.newPage({ viewport: { width: 1440, height: 700 }, deviceScaleFactor: 1 })
await p.setContent(html)
await p.screenshot({ path: out })
await b.close()
