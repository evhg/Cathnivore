// Plan item 961 probe: renders full-length Cath in several poses side by side into an HTML page, then shoots it.
// Usage: npx tsx scripts/cath-961-lineup.ts <out.png>
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { cathSvg, fullProportions, type CathPoseId, type CathOutfit } from '../shared/cath/cath'

const out = process.argv[2] ?? 'lineup.png'
const poses: [CathPoseId, CathOutfit][] = [['present', 'field'], ['point', 'field'], ['wave', 'field'], ['present', 'market'], ['present', 'gown'], ['present', 'wax']]
const css = readFileSync(new URL('../shared/cath/cath.css', import.meta.url), 'utf8')
const figs = poses.map(([pose, outfit]) => `<div class="f">${cathSvg({ framing: 'full', pose, outfit })}<p>${pose}/${outfit}</p></div>`).join('')
const html = `<!doctype html><style>${css} body{margin:0;background:#f4ead8;display:flex;gap:8px;padding:8px;font:12px sans-serif}.f{width:230px}.f svg{width:100%;height:auto;display:block}</style>${figs}`
writeFileSync(out.replace(/\.png$/, '.html'), html)
console.log(fullProportions())
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1440, height: 760 } })
await p.setContent(html)
await p.screenshot({ path: out })
await b.close()
