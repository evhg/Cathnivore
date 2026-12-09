import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../games/hedgerow/src/levels'
import { stillKey } from '../games/hedgerow/src/stillKey'

// Plan item 583: every level card has a 3D still of its level (scripts/hedgerow-stills.mjs bakes them).
describe('Hedgerow level stills', () => {
  it('has a still for every level', () => {
    const missing = LEVELS.filter((lv) => {
      const f = `games/hedgerow/public/stills/level-${lv.id}.webp`
      return !existsSync(f) || statSync(f).size < 4000
    }).map((lv) => lv.id)
    expect(missing).toEqual([])
  })
  // Plan item 923: the still is the level card's postcard: a level whose field changed after its still was shot fails
  // here until it is re-shot (scripts/hedgerow-stills.mjs <id> <id>, then scripts/hedgerow-stills-manifest.ts <id>).
  it("has a still shot after its field last changed", () => {
    const shot = JSON.parse(readFileSync('games/hedgerow/public/stills/fields.json', 'utf8')) as Record<string, string>
    const stale = LEVELS.filter((lv) => shot[String(lv.id)] !== stillKey(lv)).map((lv) => lv.id)
    expect(stale).toEqual([])
  })
})
