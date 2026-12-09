// Plan item 808: a contact sheet of the full-length figure (poses x outfits), for before/after shots and measuring.
// npx tsx scripts/cath-808-sheet.ts <out.html>
import { readFileSync, writeFileSync } from 'node:fs'
import { cathSvg, type CathPoseId, type CathOutfit } from '../shared/cath/cath'

const out = process.argv[2] ?? 'cath-808.html'
const css = readFileSync('shared/cath/cath.css', 'utf8')
const poses: CathPoseId[] = (process.env.POSES?.split(',') as CathPoseId[] | undefined) ?? ['point', 'wave', 'crossed', 'clasped', 'hip', 'cheer']
const outfits: CathOutfit[] = (process.env.OUTFITS?.split(',') as CathOutfit[] | undefined) ?? ['field', 'market', 'trench']
const cells = outfits
  .flatMap((o) => poses.map((p) => `<figure><div class="f">${cathSvg({ framing: (process.env.FRAMING as never) ?? 'full', pose: p, outfit: o })}</div><figcaption>${o} ${p}</figcaption></figure>`))
  .join('')
writeFileSync(out, `<!doctype html><meta charset="utf-8"><style>${css}
body{margin:0;background:#f4ead8;font:12px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;padding:8px}
figure{margin:0}.f svg{width:100%;height:auto;display:block}</style>${cells}`)
console.log(out)
