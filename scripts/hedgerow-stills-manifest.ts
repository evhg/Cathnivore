// Plan item 923: records each Hedgerow level's field hash (stillKey) beside its still. Run it after
// scripts/hedgerow-stills.mjs re-shoots stills: npx tsx scripts/hedgerow-stills-manifest.ts [ids...] (none: every level).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { LEVELS } from '../games/hedgerow/src/levels'
import { stillKey } from '../games/hedgerow/src/stillKey'

const file = 'games/hedgerow/public/stills/fields.json'
const ids = process.argv.slice(2).map(Number)
const old: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
for (const lv of LEVELS) if (!ids.length || ids.includes(lv.id)) old[String(lv.id)] = stillKey(lv)
writeFileSync(file, JSON.stringify(old, null, 0) + '\n')
console.log(`stills manifest: ${Object.keys(old).length} levels -> ${file}`)
