// Plan item 957: NIGHT SHIFT's HUD shows the 3D sculpt's baked faces, not the shared 2D cartoon face.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cathFaceFile } from '../games/cathode/src/ui/cathface'
// @ts-expect-error: a plain ES module shared with the Node script
import { FACE_ATLAS_MANIFEST, faceAtlasHash } from '../scripts/keyart-sources.mjs'

const FACES = ['smirk', 'determined', 'worried', 'wink', 'delighted', 'wince'] as const

describe('NIGHT SHIFT face atlas (plan item 957)', () => {
  it("the HUD doesn't draw the shared 2D Cath", () => {
    for (const f of ['hud.ts', 'cathface.ts']) expect(readFileSync(`games/cathode/src/ui/${f}`, 'utf8')).not.toMatch(/shared\/cath\//)
  })
  it("nothing in NIGHT SHIFT draws the shared 2D Cath face or scene, or loads its CSS (slices 3-4)", () => {
    const files = (readdirSync('games/cathode/src', { recursive: true }) as string[]).filter((n) => n.endsWith('.ts'))
    expect(files.length).toBeGreaterThan(50)
    for (const f of files) {
      const src = readFileSync(`games/cathode/src/${f}`, 'utf8')
      expect(src, f).not.toMatch(/shared\/cath\/(cath|scene|cath\.css)["']/)
    }
  })
  it("the upright screen's cameo has a sharp 512 px smirk", () => {
    expect(statSync('games/cathode/public/cath-face/smirk-512.webp').size).toBeGreaterThan(4000)
  })
  it('every bark face has a baked file at 256 and 128 px, the atlas under 120 KiB', () => {
    let total = 0
    for (const face of FACES)
      for (const size of [256, 128]) {
        const st = statSync(`games/cathode/public/cath-face/${cathFaceFile(face)}-${size}.webp`)
        expect(st.size).toBeGreaterThan(1000)
      }
    for (const face of new Set(FACES.map(cathFaceFile))) for (const size of [256, 128]) total += statSync(`games/cathode/public/cath-face/${face}-${size}.webp`).size
    total += statSync('games/cathode/public/cath-face/smirk-512.webp').size
    expect(total).toBeLessThan(120 * 1024)
  })
  it('the atlas was baked after the sculpt last changed', () => {
    const m = JSON.parse(readFileSync(FACE_ATLAS_MANIFEST, 'utf8')) as { hash: string }
    expect(m.hash, 're-bake: build:site, preview on :4180, node scripts/cathode-face-atlas.mjs').toBe(faceAtlasHash())
  })
  it('the baked files are WebP', () => {
    const b = readFileSync('games/cathode/public/cath-face/smirk-256.webp')
    expect(b.subarray(8, 12).toString()).toBe('WEBP')
  })
})
